import Counter, { ICounter } from '../models/counter';

/**
 * Counter repository for atomic increment operations
 */

/**
 * Get the next sequence value for a counter using atomic increment
 * This uses MongoDB's findOneAndUpdate with $inc for thread-safe atomic increment
 * Creates the counter if it doesn't exist (upsert)
 * 
 * @param counterId - Unique identifier for the counter (e.g., "invoice")
 * @returns Promise resolving to the next sequence value
 * @throws Error if the operation fails
 */
export async function getNextSequenceValue(counterId: string): Promise<number> {
  const counter = await Counter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { sequence_value: 1 } },
    { 
      new: true, 
      upsert: true,
      setDefaultsOnInsert: true
    }
  ).exec();
  
  if (!counter) {
    throw new Error(`Failed to get next sequence value for counter: ${counterId}`);
  }
  
  return counter.sequence_value;
}

/**
 * Get current sequence value without incrementing
 * 
 * @param counterId - Unique identifier for the counter
 * @returns Promise resolving to current sequence value, or 0 if counter doesn't exist
 */
export async function getCurrentSequenceValue(counterId: string): Promise<number> {
  const counter = await Counter.findById(counterId).exec();
  return counter ? counter.sequence_value : 0;
}

/**
 * Initialize or reset a counter to a specific value
 * WARNING: Use with caution as this can cause duplicate sequence numbers
 * 
 * @param counterId - Unique identifier for the counter
 * @param value - Value to set the counter to
 * @returns Promise resolving to the updated counter
 * @throws Error if the operation fails
 */
export async function setSequenceValue(counterId: string, value: number): Promise<ICounter> {
  const counter = await Counter.findOneAndUpdate(
    { _id: counterId },
    { $set: { sequence_value: value } },
    { 
      new: true, 
      upsert: true 
    }
  ).exec();
  
  if (!counter) {
    throw new Error(`Failed to set sequence value for counter: ${counterId}`);
  }
  
  return counter;
}

/**
 * Delete a counter permanently from the database
 * WARNING: This operation cannot be undone
 * 
 * @param counterId - Unique identifier for the counter
 * @returns Promise resolving to true if deleted, false if not found
 */
export async function deleteCounter(counterId: string): Promise<boolean> {
  const result = await Counter.findByIdAndDelete(counterId).exec();
  return result !== null;
}
