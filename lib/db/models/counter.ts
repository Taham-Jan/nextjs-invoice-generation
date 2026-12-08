import mongoose, { Schema } from 'mongoose';

/**
 * Counter interface for TypeScript
 * Note: _id is string instead of ObjectId for this collection
 */
export interface ICounter {
  _id: string;
  sequence_value: number;
}

/**
 * Counter schema for auto-incrementing invoice numbers
 */
const CounterSchema = new Schema<ICounter>({
  _id: { 
    type: String, 
    required: true 
  },
  sequence_value: { 
    type: Number, 
    required: true, 
    default: 0 
  }
}, { _id: false });

// Prevent model recompilation in development (Next.js hot reload)
const Counter = mongoose.models.Counter || mongoose.model<ICounter>('Counter', CounterSchema);

export default Counter;
