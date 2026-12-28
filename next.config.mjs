/** The studio screens are static files in /public. "/" serves them; middleware keeps everything behind Google sign-in. */
export default {
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/index.html' }] };
  },
};
