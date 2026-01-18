import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import router from './routes/system.routes';

const app = express();

app.use(cors({
  origin: "*",
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
// app.use('/api/auth', authRoutes);
// app.use('/api/activity', activityRoutes);
app.use('/api/systems', router)

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

export default app;
