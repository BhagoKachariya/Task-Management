import { RequestHandler } from 'express';
import { z } from 'zod';
import * as auth from '../services/auth';
import { createUserSchema, loginSchema, registerSchema, signupSchema } from '../validators/auth';

export const register: RequestHandler = async (req, res) => {
  res.status(201).json(await auth.registerFirstAdmin(registerSchema.parse(req.body)));
};
export const login: RequestHandler = async (req, res) => {
  res.json(await auth.login(loginSchema.parse(req.body)));
};
export const signup: RequestHandler = async (req, res) => {
  const result = await auth.signup(signupSchema.parse(req.body));
  res.status(201).json(result);
};
export const me: RequestHandler = (_req, res) => {
  res.json({ user: auth.toPublic(res.locals.user) });
};
export const addUser: RequestHandler = async (req, res) => {
  const user = await auth.createUser(createUserSchema.parse(req.body));
  res.status(201).json({ user: auth.toPublic(user) });
};
export const verifyOtp: RequestHandler = async (req, res) => {
  const { email, code } = z.object({ email: z.string().trim().toLowerCase().pipe(z.email()), code: z.string().regex(/^\d{6}$/, 'Enter the 6 digit code') }).parse(req.body);
  res.json(await auth.verifyOtp(email, code));
};
