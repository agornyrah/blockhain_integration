-- Add tx_hash column to ownership_history table
ALTER TABLE ownership_history ADD COLUMN tx_hash TEXT;
