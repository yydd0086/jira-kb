import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import routes from './routes/index.js';
import { setupSocketIO } from './socketServer.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
app.use('/api', routes);

// Create HTTP server and attach Socket.IO
const httpServer = createServer(app);
setupSocketIO(httpServer);

httpServer.listen(PORT, () => {
  console.log(`🚀 KB Pang API running on port ${PORT}`);
  console.log(`🔌 Socket.IO enabled on port ${PORT}`);
});
