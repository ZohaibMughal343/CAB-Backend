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
  const quantity = escapeHtml(String(o.cart?.[0]?.orderQuantity ?? 'N/A'));
  const backType = escapeHtml(String(o.cart?.[0]?.backType ?? 'N/A'));
  const total = o.totalAmount != null ? escapeHtml(String(o.totalAmount)) : 'N/A';
  const buttonSize = escapeHtml(String(o.cart?.[0]?.size ?? 'N/A'));
  // const deliveryDate = escapeHtml(String(o.cart?.[0]?.deliveryDate ?? 'Unavailable'));

  return `
    <div style="font-family: Arial, sans-serif; background-color: #f4f4f4; margin: 0; padding: 20px;">
      <div style="max-width:600px;margin-left:auto;margin-right:auto;background:#fff;padding:20px;border-radius:10px;box-shadow:0 0 10px rgba(0,0,0,0.08);text-align:center;">
        <h2 style="font-size:24px;color:#333;margin:0 0 8px 0;">Thank You for Your Order, ${customerName}!</h2>
        <p style="margin:6px 0 0 0">Your order <strong>#${orderId}</strong> has been successfully placed.</p>

        <div style="background:#f8f8f8;padding:15px;border-radius:8px;margin:20px 0;text-align:center;">
          <!-- <h3 style="margin:0 0 8px 0">Order Details</h3> -->
          ${imageUrl ? `<img src="${imageUrl}" alt="Product preview" style="width:100%;max-width:150px;border-radius:8px;margin:12px 0;">` : ''}
          
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
            <div style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0;">
              <p style="margin: 0; font-size: 13px; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: 0.5px;">Order Details</p>
            </div>
            <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; font-size: 14px;">
              <tr style="border-top: 1px solid #f1f5f9;">
                <td style="padding: 12px 16px; color: #64748b;">Button Size</td>
                <td style="padding: 12px 16px; text-align: right; font-weight: 600; color: #1e293b;">${buttonSize}</td>
              </tr>
              <tr>
                <td style="padding: 12px 16px; color: #64748b;">Quantity</td>
                <td style="padding: 12px 16px; text-align: right; font-weight: 600; color: #1e293b;">${quantity}</td>
              </tr>
              <tr style="border-top: 1px solid #f1f5f9;">
                <td style="padding: 12px 16px; color: #64748b;">Back Type</td>
                <td style="padding: 12px 16px; text-align: right; font-weight: 600; color: #1e293b;">${backType}</td>
              </tr>
              <tr style="border-top: 2px solid #e2e8f0; background: #f1f5f9;">
                <td style="padding: 14px 16px; font-weight: 700; color: #0f172a; font-size: 15px;">Total</td>
                <td style="padding: 14px 16px; text-align: right; font-weight: 700; color: #0f172a; font-size: 15px;">$${total}</td>
              </tr>
            </table>
          </div>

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

const STAR_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/72x72/2b50.png';

function generateStarsImage(rating, { size = 32, gap = 4 } = {}) {
  const r = Math.max(0, Math.min(5, Number(rating) || 0));
  return Array.from({ length: 5 }, (_, i) => {
    const filled = i < r;
    const marginRight = i === 4 ? 0 : `${gap}px`;
    const opacity = filled ? '1' : '0.35';
    return `
      <img 
        src="${STAR_CDN}" 
        alt="Star ${i + 1}" 
        width="${size}" 
        height="${size}" 
        style="width:${size}px;height:${size}px;margin-right:${marginRight};vertical-align:middle;display:inline-block;opacity:${opacity};"
      />
    `;
  }).join('');
}

function generateFeedbackEmailHTML(feedback = {}) {
  const f = toPlain(feedback || {});
  // const rating = Math.max(0, Math.min(5, Number(f.rating) || 0));
  const email = escapeHtml(f.email || 'Valued customer');
  // const message = f.message ?? f.comment ?? '';

  // const stars = `
  //   <!--[if mso]>
  //     <p style="margin:0;font-size:36px;color:#10b981;letter-spacing:6px;line-height:1.1;">
  //       ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}
  //     </p>
  //   <![endif]-->
  //   <!--[if !mso]><!-->
  //     <div style="font-size:0;line-height:0;">
  //       ${generateStarsImage(rating, { size: 36, gap: 6 })}
  //     </div>
  //   <!--<![endif]-->
  // `;

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8"/>
      <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
      <meta name="color-scheme" content="light dark"/>
      <title>Thank You for Your Feedback</title>
      <style type="text/css">
        @media only screen and (max-width: 620px) {
          table[width="600"] { width: 100% !important; }
          td[style*="padding:40px"] { padding: 28px 20px !important; }
          td[style*="padding:28px 40px"] { padding: 24px 20px !important; }
        }
        @media (prefers-color-scheme: dark) {
          body { background-color: #111827 !important; }
          .light-bg { background-color: #1f2937 !important; }
          .card-bg { background-color: #111827 !important; border-color: #374151 !important; }
          .text-dark { color: #e5e7eb !important; }
          .text-muted { color: #9ca3af !important; }
        }
      </style>
    </head>
    <body style="margin:0;padding:0;background-color:#f4f1ec;font-family:'Helvetica Neue',Arial,sans-serif;-webkit-font-smoothing:antialiased;">

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f1ec;">
    <tr><td align="center" style="padding:32px 16px;">

    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

      <!-- Header -->
      <tr>
        <td style="background:linear-gradient(135deg,#059669,#34d399);border-radius:16px 16px 0 0;padding:40px 40px 32px;text-align:center;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td align="center" style="padding-bottom:20px;">
                <div style="display:inline-block;background:rgba(255,255,255,0.18);border-radius:50%;width:64px;height:64px;line-height:64px;text-align:center;">
                  <span style="font-size:32px;">💚</span>
                </div>
              </td>
            </tr>
            <tr>
              <td align="center">
                <h1 style="margin:0;font-size:26px;font-weight:700;color:#ffffff;letter-spacing:-0.5px;">Thank You for Your Feedback!</h1>
                <p style="margin:8px 0 0;font-size:15px;color:rgba(255,255,255,0.9);">Your opinion matters to us</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <!-- Body -->
      <tr>
        <td class="light-bg" style="background-color:#ffffff;padding:40px 40px 36px;">

            <p class="text-dark" style="margin:0 0 28px;font-size:16px;color:#1a1a2e;line-height:1.65;">
              Thank you sincerely for taking the time to share your valuable feedback with us.<br><br>  
              At Create A Button, we are genuinely committed to delivering the best possible experience to every customer. Insights like yours play a crucial role in helping us identify what’s working well and where we have opportunities to improve — whether it’s product quality, website usability, delivery experience, or customer support.<br><br>  
              We truly appreciate your honesty and the effort you put into sharing your thoughts. Rest assured that your input has been received and will be carefully reviewed by our team.<br><br>
              Thank you once again for being part of our community and for helping us grow.
            </p>

              <!-- CTA -->
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr><td align="center" style="padding:8px 0 8px;">
                <a href="https://createabutton.com/" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#059669,#34d399);color:#ffffff;font-size:15px;font-weight:600;padding:14px 40px;border-radius:10px;text-decoration:none;letter-spacing:0.3px;">Visit Our Store</a>
              </td></tr>
            </table>

        </td>
      </tr>

      <!-- Footer -->
      <tr>
        <td class="light-bg" style="background:#fafaf9;border-radius:0 0 16px 16px;padding:28px 40px;text-align:center;border-top:1px solid #f0ede8;">
          <p style="margin:0 0 10px;font-size:13px;color:#78716c;">
            Need help? Contact us at 
            <a href="mailto:support@createabutton.com" style="color:#059669;text-decoration:none;font-weight:500;">support@createabutton.com</a>
          </p>
          <p style="margin:0;font-size:12px;color:#a8a29e;">
            © ${new Date().getFullYear()} Create A Button · All rights reserved
          </p>
        </td>
      </tr>

    </table>
    </td></tr>
    </table>

    </body>
    </html>
  `;
}

function generateFeedbackEmailText(feedback = {}) {
  const f = toPlain(feedback || {});
  const rating = Math.max(0, Math.min(5, Number(f.rating) || 0));
  const message = f.message ?? f.comment ?? '';
  const emailLine = f.email ? `From: ${f.email}\n` : '';
  return `${emailLine}Rating: ${rating}/5\n\nMessage:\n${message || '—'}\n\nThank you for your feedback!\nWe truly appreciate it.\n\nThis is an automated message — please do not reply.`;
}

// The sendThankYouEmail function remains unchanged (or minimally adjusted for from address)
async function sendThankYouEmail(mailTo, feedback) {
  if (!mailTo) {
    console.warn('sendThankYouEmail: missing mailTo, skipping');
    return null;
  }

  const payloadFeedback = toPlain(feedback || {});
  const html = generateFeedbackEmailHTML(payloadFeedback);
  const text = generateFeedbackEmailText(payloadFeedback);

  const mailPayload = {
    from: process.env.MAIL_FROM || 'no-reply@createabutton.com',
    to: mailTo,
    subject: 'Thank You for Your Feedback – Create A Button',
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
