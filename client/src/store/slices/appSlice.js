import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { healthService } from '@/services/healthService';

export const checkServerHealth = createAsyncThunk(
  'app/checkServerHealth',
  async (_, { rejectWithValue }) => {
    try {
      return await healthService.check();
    } catch (error) {
      return rejectWithValue(error.message);
    }
  }
);

const initialState = {
  serverStatus: 'idle',
  healthData: null,
  error: null,
};

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    resetHealthStatus: (state) => {
      state.serverStatus = 'idle';
      state.healthData = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(checkServerHealth.pending, (state) => {
        state.serverStatus = 'loading';
        state.error = null;
      })
      .addCase(checkServerHealth.fulfilled, (state, action) => {
        state.serverStatus = 'succeeded';
        state.healthData = action.payload;
      })
      .addCase(checkServerHealth.rejected, (state, action) => {
        state.serverStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { resetHealthStatus } = appSlice.actions;
export default appSlice.reducer;
