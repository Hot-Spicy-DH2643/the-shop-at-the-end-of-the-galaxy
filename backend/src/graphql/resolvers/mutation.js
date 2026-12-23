import { updateUserName } from '../../services/userService.js';

export const mutationResolvers = {
  Mutation: {
    // Add mutation resolvers here as needed
    placeholder: () => 'This is a placeholder mutation',

    // Update user name (own account only)
    updateUserName: async (parent, { uid, name }, context) => {
      if (!context.user) {
        throw new Error('Authentication required');
      }
      if (context.user.uid !== uid) {
        throw new Error('Not allowed to modify another user');
      }

      try {
        console.log('Updating user name:', { uid, name });
        return await updateUserName(uid, name);
      } catch (error) {
        console.error('Error in updateUserName resolver:', error);
        throw new Error(`Failed to update user name: ${error.message}`);
      }
    },
  },
};
