import { RequestHandler } from 'express';
import * as auth from '../services/auth';
import { createUserSchema, loginSchema, registerSchema } from '../validators/auth';

export const register: RequestHandler = async (req, res) => {
  res.status(201).json(await auth.registerFirstAdmin(registerSchema.parse(req.body)));
};
export const login: RequestHandler = async (req, res) => {
  res.json(await auth.login(loginSchema.parse(req.body)));
};
export const me: RequestHandler = (_req, res) => {
  res.json({ user: auth.toPublic(res.locals.user) });
};
export const addUser: RequestHandler = async (req, res) => {
  const user = await auth.createUser(createUserSchema.parse(req.body));
  res.status(201).json({ user: auth.toPublic(user) });
};
