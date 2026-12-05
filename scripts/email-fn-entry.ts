// Bundled into supabase/functions/order-email/letters.js by
// `npm run build:email-fn`, so the server writes exactly the letters the site
// used to write in the browser. Do not import anything browser-only here.
export { toOrder } from "../lib/orders-remote";
export {
  orderEmailHtml, orderEmailSubject,
  liveEmailHtml, liveEmailSubject,
  readyEmailHtml, readyEmailSubject,
} from "../lib/order-email";
export { CONTACT } from "../lib/contact";
