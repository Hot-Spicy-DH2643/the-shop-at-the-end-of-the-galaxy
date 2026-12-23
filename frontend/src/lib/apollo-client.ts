import { HttpLink } from '@apollo/client';
import { ApolloClient, InMemoryCache } from '@apollo/client';

// Apollo Client requires non-default options to be declared for type safety.
// "classic" keeps the explicit `client.query<TData>()` generics used here.
declare module '@apollo/client' {
  export interface TypeOverrides {
    signatureStyle: 'classic';
  }
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ApolloClient {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace DeclareDefaultOptions {
      interface WatchQuery {
        errorPolicy: 'ignore';
      }
      interface Query {
        errorPolicy: 'all';
      }
    }
  }
}

// Create HTTP link to your GraphQL endpoint with credentials
const httpLink = new HttpLink({
  // In production the backend is served from the same domain (vercel.json)
  uri:
    process.env.NEXT_PUBLIC_GRAPHQL_URI ||
    (process.env.NODE_ENV === 'production'
      ? '/graphql'
      : 'http://localhost:3001/graphql'),
  credentials: 'include', // Include cookies in requests
});

// Create Apollo Client - no auth link needed as we use session cookies
const client = new ApolloClient({
  link: httpLink,
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: {
      errorPolicy: 'ignore',
    },
    query: {
      errorPolicy: 'all',
    },
  },
});

export default client;
