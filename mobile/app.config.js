/**
 * Effective Expo config. The app only permits cleartext HTTP when the
 * configured API is explicitly local (http://), so production builds built
 * with an https:// API URL block plaintext traffic.
 */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL || '').trim();
const cleartext = apiUrl.startsWith('http://');

module.exports = ({ config }) => ({
  ...config,
  plugins: (config.plugins || []).map((plugin) => {
    if (Array.isArray(plugin) && plugin[0] === 'expo-build-properties') {
      return [
        plugin[0],
        {
          ...(plugin[1] || {}),
          android: {
            ...((plugin[1] && plugin[1].android) || {}),
            usesCleartextTraffic: cleartext,
          },
        },
      ];
    }
    return plugin;
  }),
});
