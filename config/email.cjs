require("dotenv").config();
const nodemailer = require("nodemailer");
const { secret } = require("./secret.cjs");

// Updated sendEmail function that returns a Promise
module.exports.sendEmail = (emailData) => {
  return new Promise((resolve, reject) => {
    const transporter = nodemailer.createTransport({
      host: secret.email_host,
      // ...(false ?
      //   { service: secret.email_service } : {}),
      port: secret.email_port,
      secure: true,
      auth: {
        user: secret.email_user,
        pass: secret.email_pass,
      },
    });

    // Verify transporter configuration
    transporter.verify(function (err, success) {
      if (err) {
        console.log("Transporter verification error:", err.message);
        reject(new Error(`Email configuration error: ${err.message}`));
        return;
      } else {
        console.log("Server is ready to take our messages");
      }
    });

    // Prepare email options
    const mailOptions = {
      from: secret.email_user,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
    };

    // Send email
    transporter.sendMail(mailOptions, (err, data) => {
      if (err) {
        console.error("Error sending email:", err.message);
        reject(new Error(`Error sending email: ${err.message}`));
      } else {
        console.log("Email sent successfully:", data);
        resolve({
          status: "success",
          message: "Email sent successfully",
          data: data,
        });
      }
    });
  });
};
