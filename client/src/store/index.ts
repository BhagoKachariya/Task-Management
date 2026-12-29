import { configureStore, createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { api, errorMessage } from '../services/api';
import type { User } from '../types';

interface AuthState { user: User | null; loading: boolean; error: string | null }
const initialState: AuthState = { user: null, loading: !!localStorage.getItem('token'), error: null };

export const signIn = createAsyncThunk('auth/signIn',
  async ({ mode, ...body }: { mode: 'login' | 'register'; email: string; password: string; fullName?: string }, t) => {
    try {
      const { data } = await api.post<{ token: string; user: User }>(`/auth/${mode}`, body);
      localStorage.setItem('token', data.token);
      return data.user;
    } catch (e) { return t.rejectWithValue(errorMessage(e)); }
  });
export const loadUser = createAsyncThunk('auth/me', async () => (await api.get<{ user: User }>('/auth/me')).data.user);

const auth = createSlice({
  name: 'auth', initialState,
  reducers: { logout: (s) => { localStorage.removeItem('token'); s.user = null; s.loading = false; } },
  extraReducers: (b) => {
    b.addCase(signIn.pending, (s) => { s.error = null; })
      .addCase(signIn.fulfilled, (s, a) => { s.user = a.payload; })
      .addCase(signIn.rejected, (s, a) => { s.error = a.payload as string; })
      .addCase(loadUser.fulfilled, (s, a) => { s.user = a.payload; s.loading = false; })
      .addCase(loadUser.rejected, (s) => { s.loading = false; });
  },
});
export const { logout } = auth.actions;
export const store = configureStore({ reducer: { auth: auth.reducer } });
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<ReturnType<typeof store.getState>>();
