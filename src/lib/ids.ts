/**
 * ids.ts: makes a unique ID for every new bin and item, like "3f2b9c1e-...".
 * The ID is the permanent internal name. The code (WT-004) is what people see.
 * crypto.randomUUID only works on https or localhost, which is one reason the
 * live site must be https.
 */
export const newId = () => crypto.randomUUID()
