import { Router } from 'express';
import { repository } from '../data/repository.js';

const router = Router();

router.get('/', (req, res) => {
  res.json({ status: 'ok', repositoryMode: repository.mode, timestamp: new Date().toISOString() });
});

export default router;
