import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { api, errorMessage } from '../services/api';
import type { User, UserStatus } from '../types';

interface AuthState { user: User | null; loading: boolean; error: string | null }
const initialState: AuthState = { user: null, loading: !!localStorage.getItem('token'), error: null };

export const signIn = createAsyncThunk('auth/signIn',
  async ({ email, password }: { email: string; password: string }, t) => {
    try {
      const { data } = await api.post<{ email: string }>('/auth/login', { email, password });
      return data.email;
    } catch (e) { return t.rejectWithValue(errorMessage(e)); }
  });
export const signUp = createAsyncThunk('auth/signUp',
  async (body: { fullName: string; email: string; password: string; confirmPassword: string; department: string; designation: string }, t) => {
    try {
      const { data } = await api.post<{ email: string; message: string }>('/auth/signup', body);
      return data;
    } catch (e) { return t.rejectWithValue(errorMessage(e)); }
  });
export const verifyOtp = createAsyncThunk('auth/verifyOtp', async (body: { email: string; code: string }, t) => {
  try {
    const { data } = await api.post<{ token?: string; user?: User; message?: string }>('/auth/verify-otp', body);
    if (data.token) localStorage.setItem('token', data.token);
    return data;
  } catch (e) { return t.rejectWithValue(errorMessage(e)); }
});
export const loadUser = createAsyncThunk('auth/me', async () => (await api.get<{ user: User }>('/auth/me')).data.user);

const auth = createSlice({
  name: 'auth', initialState,
  reducers: { logout: (s) => { localStorage.removeItem('token'); s.user = null; s.loading = false; } },
  extraReducers: (b) => {
    b.addCase(signIn.pending, (s) => { s.error = null; })
      .addCase(verifyOtp.pending, (s) => { s.error = null; })
      .addCase(verifyOtp.fulfilled, (s, a) => { s.user = a.payload.user ?? null; })
      .addCase(verifyOtp.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(signIn.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(signUp.fulfilled, (s, a) => { s.user = null; })
      .addCase(signUp.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(loadUser.fulfilled, (s, a) => { s.user = a.payload; s.loading = false; })
      .addCase(loadUser.rejected, (s) => { s.loading = false; });
  },
});
export const { logout } = auth.actions;
export const store = configureStore({ reducer: { auth: auth.reducer } });
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<ReturnType<typeof store.getState>>();
