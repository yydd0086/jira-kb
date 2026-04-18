/**
 * Webhook Service - Feishu (Lark) / DingTalk notifications
 * Supports Feishu custom bots and DingTalk custom robots
 */
import { getOne, run } from '../db/database.js';

export interface WebhookConfig {
  id: string;
  space_id: string;
  provider: 'feishu' | 'dingtalk';
  webhook_url: string;
  secret?: string;          // Feishu: sign secret; DingTalk: secret
  enabled: boolean;
  events: string[];         // ['comment', 'mention', 'page_update']
  created_at: string;
}

// ============ Feishu (Lark) ============

interface FeishuTextMessage {
  msg_type: 'text';
  content: { text: string };
}

interface FeishuInteractiveMessage {
  msg_type: 'interactive';
  card: FeishuCard;
}

interface FeishuCard {
  header: { title: { tag: 'plain_text'; text: string }; template: string };
  elements: FeishuCardElement[];
}

interface FeishuCardElement {
  tag: 'div' | 'hr' | 'action';
  text?: { tag: 'lark_md'; text: string };
  actions?: FeishuAction[];
  action_type?: string;
  action_text?: { tag: 'plain_text'; text: string };
  action_url?: string;
}

/** Sign for Feishu custom bot (HMAC-SHA256) */
async function signFeishu(secret: string, timestamp: number): Promise<string> {
  const { createHmac } = await import('crypto');
  const stringToSign = `${timestamp}\n${secret}`;
  const hmac = createHmac('sha256', secret);
  hmac.update(stringToSign);
  return hmac.digest('base64');
}

/** Send message to Feishu webhook */
async function sendFeishuMessage(
  webhookUrl: string,
  message: FeishuTextMessage | FeishuInteractiveMessage,
  secret?: string
): Promise<boolean> {
  try {
    let url = webhookUrl;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (secret) {
      const timestamp = Date.now();
      const sign = await signFeishu(secret, timestamp);
      url = `${webhookUrl}&timestamp=${timestamp}&sign=${encodeURIComponent(sign)}`;
    }

    const body = secret
      ? { ...message, timestamp: Date.now() }
      : message;

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
    const result = await resp.json() as { code: number; msg: string };
    return result.code === 0;
  } catch (err) {
    console.error('[Feishu] Send failed:', err);
    return false;
  }
}

// ============ DingTalk ============

interface DingTalkTextMessage {
  msgtype: 'text';
  text: { content: string };
}

interface DingTalkMarkdownMessage {
  msgtype: 'markdown';
  markdown: { title: string; text: string };
}

/** Send message to DingTalk webhook */
async function sendDingTalkMessage(
  webhookUrl: string,
  message: DingTalkTextMessage | DingTalkMarkdownMessage,
  secret?: string
): Promise<boolean> {
  try {
    let url = webhookUrl;

    // Add access_token if not in URL
    if (!url.includes('access_token=') && secret) {
      // For custom robots with secret, need to sign
      const { createHmac, randomBytes } = await import('crypto');
      const timestamp = Date.now();
      const sign = createHmac('sha256', secret)
        .update(`${timestamp}\n${secret}`)
        .digest('base64');
      const separator = url.includes('?') ? '&' : '?';
      url = `${url}${separator}timestamp=${timestamp}&sign=${encodeURIComponent(sign)}`;
    }

    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const result = await resp.json() as { errcode: number; errmsg: string };
    return result.errcode === 0;
  } catch (err) {
    console.error('[DingTalk] Send failed:', err);
    return false;
  }
}

// ============ Webhook Service ============

export class WebhookService {
  /** List webhook configs for a space */
  listBySpace(spaceId: string): WebhookConfig[] {
    return getAll('SELECT * FROM space_webhooks WHERE space_id = ?', [spaceId]);
  }

  /** Create webhook config */
  async create(data: {
    spaceId: string;
    provider: 'feishu' | 'dingtalk';
    webhookUrl: string;
    secret?: string;
    events?: string[];
  }): Promise<WebhookConfig> {
    const { v4: uuidv4 } = await import('uuid');
    const { run } = await import('../db/database.js');
    const id = uuidv4();
    run(
      `INSERT INTO space_webhooks (id, space_id, provider, webhook_url, secret, enabled, events, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, datetime('now'))`,
      [id, data.spaceId, data.provider, data.webhookUrl, data.secret || null,
       JSON.stringify(data.events || ['comment', 'mention', 'page_update'])]
    );
    return getOne('SELECT * FROM space_webhooks WHERE id = ?', [id]);
  }

  /** Update webhook */
  async update(id: string, data: Partial<{
    webhookUrl: string;
    secret: string;
    enabled: boolean;
    events: string[];
  }>): Promise<WebhookConfig | null> {
    const existing = getOne('SELECT * FROM space_webhooks WHERE id = ?', [id]);
    if (!existing) return null;

    const updates: string[] = [];
    const params: any[] = [];
    if (data.webhookUrl !== undefined) { updates.push('webhook_url = ?'); params.push(data.webhookUrl); }
    if (data.secret !== undefined) { updates.push('secret = ?'); params.push(data.secret); }
    if (data.enabled !== undefined) { updates.push('enabled = ?'); params.push(data.enabled ? 1 : 0); }
    if (data.events !== undefined) { updates.push('events = ?'); params.push(JSON.stringify(data.events)); }

    if (updates.length === 0) return existing;

    run(`UPDATE space_webhooks SET ${updates.join(', ')} WHERE id = ?`, [...params, id]);
    return getOne('SELECT * FROM space_webhooks WHERE id = ?', [id]);
  }

  /** Delete webhook */
  delete(id: string): void {
    run('DELETE FROM space_webhooks WHERE id = ?', [id]);
  }

  /** Trigger webhook for an event */
  async trigger(spaceId: string, event: string, data: {
    pageTitle?: string;
    pageId?: string;
    actorName?: string;
    content?: string;
    link?: string;
  }): Promise<void> {
    const webhooks = this.listBySpace(spaceId).filter(w => w.enabled && w.events.includes(event));
    if (webhooks.length === 0) return;

    const { v4: uuidv4 } = await import('uuid');
    const { run } = await import('../db/database.js');

    for (const wh of webhooks) {
      const id = uuidv4();

      let success = false;
      if (wh.provider === 'feishu') {
        success = await this.sendFeishu(wh, data);
      } else if (wh.provider === 'dingtalk') {
        success = await this.sendDingTalk(wh, data);
      }

      // Log webhook delivery
      run(
        `INSERT INTO webhook_logs (id, webhook_id, event, payload, success, created_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'))`,
        [id, wh.id, event, JSON.stringify(data), success ? 1 : 0]
      );
    }
  }

  private async sendFeishu(wh: WebhookConfig, data: {
    pageTitle?: string; pageId?: string; actorName?: string; content?: string; link?: string;
  }): Promise<boolean> {
    const text = [
      `📝 ${data.actorName || '有人'} ${this.feishuEventLabel(data.pageTitle)}`,
      data.pageTitle ? `页面：${data.pageTitle}` : '',
      data.content ? `内容：${data.content.substring(0, 100)}` : '',
      data.link ? `🔗 ${data.link}` : ''
    ].filter(Boolean).join('\n');

    return sendFeishuMessage(wh.webhook_url, {
      msg_type: 'text',
      content: { text }
    }, wh.secret || undefined);
  }

  private async sendDingTalk(wh: WebhookConfig, data: {
    pageTitle?: string; pageId?: string; actorName?: string; content?: string; link?: string;
  }): Promise<boolean> {
    const text = [
      `📝 ${data.actorName || '有人'} ${this.dingtalkEventLabel(data.pageTitle)}`,
      data.pageTitle ? `页面：${data.pageTitle}` : '',
      data.content ? `内容：${data.content.substring(0, 100)}` : ''
    ].filter(Boolean).join('\n');

    return sendDingTalkMessage(wh.webhook_url, {
      msgtype: 'text',
      text: { content: text }
    }, wh.secret || undefined);
  }

  private feishuEventLabel(pageTitle?: string): string {
    return pageTitle ? `更新了页面「${pageTitle}」` : '更新了某个页面';
  }

  private dingtalkEventLabel(pageTitle?: string): string {
    return pageTitle ? `更新了页面「${pageTitle}」` : '更新了某个页面';
  }
}

export const webhookService = new WebhookService();
