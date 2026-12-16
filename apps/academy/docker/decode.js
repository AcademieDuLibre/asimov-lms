// Helper to safely decode or return a fallback
const safeDecode = (str, fallback) => {
  if (!str) return fallback;
  try {
    return decodeURIComponent(atob(str));
  } catch (_e) {
    // If decoding fails (invalid base64), return the fallback
    return fallback;
  }
};

// The API names every field (an empty one is the academy's choice), and
// nginx only uses these when it answered a title: no fallback text here.
export default {
  desc: (r) => safeDecode(r.variables.desc64, ''),

  title: (r) => safeDecode(r.variables.title64, ''),
};
