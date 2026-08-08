import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { repository } from '../data/repository.js';
import { env } from '../config/env.js';
import { httpError } from '../utils/httpError.js';

const publicUser = ({ password, ...user }) => user;
const tokenFor = (user) => jwt.sign({ id: user.id, email: user.email }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

export async function register(req, res) {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6) throw httpError(400, 'Name, email, and a password of at least 6 characters are required');
  if (await repository.getOne('users', { email: email.toLowerCase() })) throw httpError(409, 'Email is already registered');
  const user = await repository.create('users', { name, email: email.toLowerCase(), password: await bcrypt.hash(password, 12) });
  res.status(201).json({ user: publicUser(user), token: tokenFor(user) });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = email && await repository.getOne('users', { email: email.toLowerCase() });
  if (!user || !await bcrypt.compare(password || '', user.password)) throw httpError(401, 'Invalid email or password');
  res.json({ user: publicUser(user), token: tokenFor(user) });
}

export async function me(req, res) {
  const user = await repository.getById('users', req.auth.id);
  if (!user) throw httpError(401, 'User no longer exists');
  res.json({ user: publicUser(user) });
}
