/**
 * emails.service.cjs
 * Robust order + feedback email helpers.
 *
 * Make sure your ../config/email.cjs exports an async sendEmail({ from, to, subject, html, text })
 * that returns a Promise and throws on failures (e.g., SendGrid / Nodemailer wrapper).
 */

const { sendEmail } = require('../config/email.cjs');

function escapeHtml(unsafe) {
  if (unsafe == null) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function toPlain(obj) {
  // Convert Mongoose doc -> plain object if needed
  if (obj && typeof obj.toObject === 'function') return obj.toObject();
  return obj;
}

/* ---------- Order email ---------- */

function generateOrderEmailHTML(orderData = {}) {
  const o = toPlain(orderData || {});
  const customerName = escapeHtml(o.name || 'Customer');
  const orderId = escapeHtml(String(o._id || '—'));
  const imageUrl = o.image?.url ? escapeHtml(o.image.url) : null;
  const quantity = o.cart?.[0]?.orderQuantity ?? 'N/A';
  const total =
    o.totalAmount != null ? escapeHtml(String(o.totalAmount)) : 'N/A';

  return `
    <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
      <div style="max-width:600px;margin-left:auto;margin-right:auto;background:#fff;padding:20px;border-radius:10px;box-shadow:0 0 10px rgba(0,0,0,0.08);text-align:center;">
        <h2 style="font-size:24px;color:#333;margin:0 0 8px 0;">Thank You for Your Order, ${customerName}!</h2>
        <p style="margin:6px 0 0 0">Your order <strong>#${orderId}</strong> has been successfully placed.</p>

        <div style="background:#f8f8f8;padding:15px;border-radius:8px;margin:20px 0;text-align:left;">
          <h3 style="margin:0 0 8px 0">Order Details</h3>
          ${imageUrl ? `<img src="${imageUrl}" alt="Product preview" style="width:100%;max-width:150px;border-radius:8px;margin:12px 0;">` : ''}
          <p style="margin:6px 0"><strong>Quantity:</strong> ${escapeHtml(String(quantity))}</p>
          <p style="margin:6px 0"><strong>Total Price:</strong> $${total}</p>
        </div>

        <p style="margin:12px 0 0 0">Your order is now being processed, and we will update you once it ships.</p>
        <p style="font-size:14px;color:#777;margin-top:20px;">If you have any questions, feel free to contact our support team.</p>
        <p style="font-size:14px;color:#777;margin-top:8px;">Thank you for choosing <strong>Create A Button</strong>!</p>
      </div>
    </div>
  `;
}

async function sendOrderConfirmationEmail(emailData = {}) {
  const order = toPlain(emailData.order || {});
  const mailTo = emailData.email || order.email;

  if (!mailTo) {
    console.warn(
      'sendOrderConfirmationEmail: missing recipient email, skipping send',
      { emailData }
    );
    return null;
  }

  const html = generateOrderEmailHTML(order);

  const mailPayload = {
    from: process.env.MAIL_FROM || 'no-reply@example.com',
    to: mailTo,
    subject: emailData.subject || `Order confirmation — ${order._id || ''}`,
    html,
    // optional text fallback
    text: `Thanks for your order ${order.name || ''}. Order #${order._id || ''}.`,
  };

  try {
    console.log('sendOrderConfirmationEmail: sending', {
      to: mailTo,
      subject: mailPayload.subject,
    });
    const result = await Promise.resolve(sendEmail(mailPayload));
    console.log('sendOrderConfirmationEmail: sent', { to: mailTo, result });
    return result;
  } catch (err) {
    console.error('sendOrderConfirmationEmail: error sending', {
      to: mailTo,
      err,
    });
    // If the mail service returns response details, log them for debugging
    if (err?.response) console.error('mail response:', err.response);
    return null;
  }
}

/* ---------- Feedback email ---------- */

const STAR_CDN =
  'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/72x72/2b50.png';

function generateStarsImage(
  rating,
  { size = 20, gap = 6, src = STAR_CDN } = {}
) {
  const r = Math.max(0, Math.min(5, Number(rating) || 0));
  return Array.from({ length: 5 }, (_, i) => {
    const filled = i < r;
    const marginRight = i === 4 ? 0 : gap;
    const alt = `Star ${i + 1} of 5${filled ? ' (filled)' : ''}`;
    // Using inline styles for email compatibility; opacity used to dim empty stars.
    const style = `width:${size}px;height:${size}px;display:inline-block;vertical-align:middle;margin-right:${marginRight}px;border:0;${filled ? '' : 'opacity:0.25;'}`;
    return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" width="${size}" height="${size}" style="${style}" />`;
  }).join('');
}

function generateFeedbackEmailHTML(feedback = {}) {
  const f = toPlain(feedback || {});
  const rating = Math.max(0, Math.min(5, Number(f.rating) || 0));
  const message = f.message ?? f.comment ?? '';
  const fromLine = f.email
    ? `<p style="margin:0 0 8px 0;color:#444;font-size:13px">From: ${escapeHtml(f.email)}</p>`
    : '';

  const starsHtml = `
    <!--[if mso]>
      <p style="margin:0 0 12px 0;font-size:18px;color:#f59e0b;line-height:1">
        ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}
      </p>
    <![endif]-->
    <!--[if !mso]><!-- -->
      <div style="display:inline-block;margin:0 0 12px 0;line-height:0">
        ${generateStarsImage(rating, { size: 20, gap: 6 })}
      </div>
    <!--<![endif]-->
  `;

  return `
    <div style="font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color:#111; padding:12px;">
      <h2 style="color:#0b5cff; margin:0 0 8px 0; font-size:18px;">Thanks for your feedback!</h2>
      ${fromLine}
      <div style="margin:6px 0 10px 0;">
        <strong style="font-weight:600; display:block; margin-bottom:6px; font-size:13px;">Rating</strong>
        ${starsHtml}
      </div>

      <div style="margin-top:8px;">
        <strong style="display:block;margin-bottom:6px;font-size:13px">Message</strong>
        <div style="padding:10px;border-left:4px solid #eee;background:#fafafa;color:#333;font-size:14px;border-radius:4px;">
          ${escapeHtml(message).replace(/\n/g, '<br />') || '&mdash;'}
        </div>
      </div>

      <p style="color:#888;font-size:12px;margin-top:12px;">This is an automated message — do not reply directly to this email.</p>
    </div>
  `;
}

function generateFeedbackEmailText(feedback = {}) {
  const f = toPlain(feedback || {});
  const rating = Math.max(0, Math.min(5, Number(f.rating) || 0));
  const message = f.message ?? f.comment ?? '';
  const fromLine = f.email ? `From: ${f.email}\n\n` : '';
  return `${fromLine}Rating: ${rating}/5\n\nMessage:\n${message || '—'}\n\nThis is an automated message — do not reply directly to this email.`;
}

async function sendThankYouEmail(mailTo, feedback) {
  if (!mailTo) {
    console.warn('sendThankYouEmail: missing mailTo, skipping');
    return null;
  }

  const payloadFeedback = toPlain(feedback || {});
  const html = generateFeedbackEmailHTML(payloadFeedback);
  const text = generateFeedbackEmailText(payloadFeedback);

  const mailPayload = {
    from: process.env.MAIL_FROM || 'no-reply@example.com',
    to: mailTo,
    subject: 'Thanks for your feedback',
    html,
    text,
  };

  try {
    console.log('sendThankYouEmail: sending', { to: mailTo });
    const result = await Promise.resolve(sendEmail(mailPayload));
    console.log('sendThankYouEmail: sent', { to: mailTo, result });
    return result;
  } catch (err) {
    console.error('sendThankYouEmail: error sending', { to: mailTo, err });
    if (err?.response) console.error('mail response:', err.response);
    return null;
  }
}

module.exports = {
  sendOrderConfirmationEmail,
  sendThankYouEmail,
  generateOrderEmailHTML,
  generateFeedbackEmailHTML,
};
