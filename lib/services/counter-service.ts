/**
 * Counter service for managing auto-incrementing invoice numbers
 */

import Counter from '../db/models/counter';
import connectDB from '../db/connection';

/**
 * Get the next invoice number with atomic increment
 * 
 * @returns The next invoice number
 * @throws Error if counter operation fails
 */
export async function getNextInvoiceNumber(): Promise<number> {
  try {
    // Ensure database connection
    await connectDB();
    
    // Use findOneAndUpdate with $inc for atomic increment
    // This ensures thread-safe counter increments even with concurrent requests
    const counter = await Counter.findOneAndUpdate(
      { _id: 'invoice' },
      { $inc: { sequence_value: 1 } },
      { 
        new: true, // Return the updated document
        upsert: true, // Create if doesn't exist
        setDefaultsOnInsert: true // Set default values on insert
      }
    );
    
    if (!counter) {
      throw new Error('Failed to get next invoice number');
    }
    
    return counter.sequence_value;
  } catch (error) {
    console.error('Error getting next invoice number:', error);
    throw new Error(
      `Failed to get next invoice number: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Get the current invoice number without incrementing
 * 
 * @returns The current invoice number, or 0 if counter doesn't exist
 */
export async function getCurrentInvoiceNumber(): Promise<number> {
  try {
    // Ensure database connection
    await connectDB();
    
    const counter = await Counter.findById('invoice');
    
    return counter?.sequence_value || 0;
  } catch (error) {
    console.error('Error getting current invoice number:', error);
    throw new Error(
      `Failed to get current invoice number: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Reset the invoice counter to a specific value
 * WARNING: This should only be used for testing or administrative purposes
 * 
 * @param value - The value to set the counter to
 */
export async function resetInvoiceCounter(value: number = 0): Promise<void> {
  try {
    // Ensure database connection
    await connectDB();
    
    await Counter.findOneAndUpdate(
      { _id: 'invoice' },
      { sequence_value: value },
      { upsert: true }
    );
  } catch (error) {
    console.error('Error resetting invoice counter:', error);
    throw new Error(
      `Failed to reset invoice counter: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}
