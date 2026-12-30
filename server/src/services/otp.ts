import { createHash, randomInt } from 'crypto';
import nodemailer from 'nodemailer';
import { Otp } from '../models/Otp';
import { AppError } from '../utils/AppError';

const hash = (code: string) => createHash('sha256').update(`${process.env.JWT_SECRET}:${code}`).digest('hex');

export async function sendOtp(email: string) {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS?.replace(/\s/g, '');
  if (!user || !pass) throw new AppError(503, 'Email is not set up. Add SMTP_USER and SMTP_PASS to server/.env');
  const code = String(randomInt(100000, 1000000));
  await Otp.updateOne({ email }, { hash: hash(code), expiresAt: new Date(Date.now() + 10 * 60_000), attempts: 0 }, { upsert: true });
  try {
    await nodemailer.createTransport({ service: 'gmail', auth: { user, pass } }).sendMail({
      from: `"TeamFlow" <${user}>`, to: email, subject: 'Your TeamFlow code',
      text: `Your verification code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.`,
    });
  } catch (e) {
    console.error('SMTP error', (e as Error).message);
    throw new AppError(502, 'Could not send the code email. Try again.');
  }
}

export async function checkOtp(email: string, code: string) {
  // Count the attempt first, so parallel guesses cannot skip the limit
  const otp = await Otp.findOneAndUpdate({ email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } });
  if (!otp) throw new AppError(400, 'Code expired. Sign in again to get a new one.');
  if (otp.hash !== hash(code)) throw new AppError(400, 'Wrong code');
  const used = await Otp.deleteOne({ _id: otp._id });
  if (!used.deletedCount) throw new AppError(400, 'Code already used');
}
