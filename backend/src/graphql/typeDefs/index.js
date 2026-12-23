import { mergeTypeDefs } from '@graphql-tools/merge';
import asteroid from './asteroid.js';
import dailyClaim from './dailyClaim.js';
import example from './example.js';
import mutation from './mutation.js';
import query from './query.js';
import user from './user.js';

// Merge all type definitions
export const typeDefs = mergeTypeDefs([
  asteroid,
  dailyClaim,
  example,
  mutation,
  query,
  user,
]);
