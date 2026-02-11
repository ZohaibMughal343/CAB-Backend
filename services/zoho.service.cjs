const axios = require('axios');
const { secret } = require('../config/secret.cjs');
const { ApiError } = require('../errors/ApiError.cjs');

let accessToken = '';

// Get fresh access token from refresh token
const getAccessAndRefreshToken = async () => {
  // https://accounts.zoho.com/oauth/v2/auth?scope=ZohoCRM.modules.ALL&client_id=1000.CEXKRSXK8ODFUDHYLBTF5SIXEUJAHJ&response_type=code&access_type=offline&redirect_uri=http://localhost:3000/oauth/callback

  // const apiResponse = await axios.post(
  //   'https://accounts.zoho.com/oauth/v2/token',
  //   null,
  //   {
  //     params: {
  //       grant_type: 'authorization_code',
  //       // scope: 'ZohoCRM.module.ALL',
  //       client_id: '1000.CEXKRSXK8ODFUDHYLBTF5SIXEUJAHJ',
  //       client_secret: 'aa31154040a4077946663be83fb2994d5b11dc97f5',
  //       code: '1000.6072e2eb645687974175514c9229c9e9.49ff8181ee5e406046b8f42811b42808',
  //       redirect_uri: 'http://localhost:3000/oauth/callback',
  //     },
  //   }
  // );

  const apiResponse = await axios.post(
    'https://accounts.zoho.com/oauth/v2/token',
    null,
    {
      params: {
        grant_type: 'refresh_token',
        client_id: secret?.zoho_client_id,
        client_secret: secret?.zoho_client_secret,
        refresh_token: secret?.zoho_refresh_token,
      },
    }
  );

  console.log({
    message: '[ZohoOrderSync] Authorization successful. Tokens obtained.',
    access_token: apiResponse.data.access_token,
    // refresh_token: apiResponse.data.refresh_token,
  });

  accessToken = apiResponse.data.access_token;
  // refreshToken = apiResponse.data.refresh_token;

  return { accessToken };
};

// 🧭 Helper: Make authorized Zoho call
const zohoRequest = async (
  http_method,
  http_url,
  body_content = null,
  http_options
) => {
  try {
    const apiResponse = await axios({
      method: http_method,
      url: http_url,
      data: body_content,
      headers: http_options?.headers,
      params: http_options?.params,
    });

    return apiResponse.data;
  } catch (err) {
    if (err.response?.status === 401) {
      await getAccessAndRefreshToken();
      return zohoRequest(http_method, http_url, body_content, {
        headers: http_options?.headers,
        params: http_options?.params,
      });
    }
    throw err;
  }
};

// 🔍 Find or Create Account
const ensureAccount = async (companyName) => {
  const { data: apiResponse } = await zohoRequest(
    'GET',
    `https://www.zohoapis.com/crm/v2/Accounts/search`,
    null,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
      params: {
        criteria: `(Account_Name:equals:${companyName})`,
      },
    }
  ).catch(() => ({ data: [] }));

  if (apiResponse?.[0]) return apiResponse[0].id;

  const createAccountApiResponse = await zohoRequest(
    'POST',
    `https://www.zohoapis.com/crm/v2/Accounts`,
    {
      data: [{ Account_Name: companyName }],
    },
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return createAccountApiResponse.data[0].details.id;
};

// 🔍 Find or Create Product
const ensureProduct = async (productName, price) => {
  const { data } = await zohoRequest(
    'GET',
    `https://www.zohoapis.com/crm/v2/Products/search`,
    null,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
      params: {
        criteria: `(Product_Name:equals:${productName})`,
      },
    }
  ).catch(() => ({ data: [] }));

  if (data?.[0]) return data[0].id;

  const createProductApiResponse = await zohoRequest(
    'POST',
    `https://www.zohoapis.com/crm/v2/Products`,
    {
      data: [{ Product_Name: productName, Unit_Price: price }],
    },
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );
  return createProductApiResponse.data[0].details.id;
};

const ensureContact = async (firstName, lastName, email, phone, accountId) => {
  const { data } = await zohoRequest(
    'GET',
    `https://www.zohoapis.com/crm/v2/Contacts/search`,
    null,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
      },
      params: {
        criteria: `(Email:equals:${email})`,
      },
    }
  ).catch(() => ({ data: [] }));

  if (data?.[0]) return data[0].id;

  const createContactResponse = await zohoRequest(
    'POST',
    `https://www.zohoapis.com/crm/v2/Contacts`,
    {
      data: [
        {
          First_Name: firstName,
          Last_Name: lastName || 'Customer',
          Email: email,
          Phone: phone,
          Account_Name: accountId ? { id: accountId } : undefined,
        },
      ],
    },
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
    }
  );

  return createContactResponse.data[0].details.id;
};

// 🧾 Create Sales Order
const createSalesOrder = async (order) => {
  if (!accessToken) await getAccessAndRefreshToken();

  // Ensure Account exists
  const account_id = await ensureAccount(order.companyName || 'Individual');

  const contact_id = await ensureContact(
    order.customerFirstName,
    order.customerLastName,
    order.customerEmail,
    order.customerPhone,
    account_id
  );

  // Ensure all products exist
  const product_id = await ensureProduct(
    order.items[0].name,
    order.items[0].price
  );

  // Build payload
  const salesOrderData = {
    data: [
      {
        Subject: order.subject || `Order #${Date.now()}`,
        Account_Name: { id: account_id },
        Contact_Name: { id: contact_id },
        Description: order.customerDescription,
        Lead_Source: order.leadSource,
        Email: order.customerEmail,
        Phone: order.customerPhone,
        Product_Details: [
          {
            product: {
              id: product_id,
            },
            quantity: order.items[0].quantity,
            list_price: order.items[0].price,
            Discount: order.items[0].discount,
          },
        ],
      },
    ],
  };

  const { data: apiResponse } = await zohoRequest(
    'POST',
    `https://www.zohoapis.com/crm/v2/Sales_Orders`,
    salesOrderData,
    {
      headers: {
        Authorization: `Zoho-oauthtoken ${accessToken}`,
        'Content-Type': 'application/json',
      },
      params: {
        scope: 'ZohoCRM.modules.salesorders.ALL',
      },
    }
  );

  if (apiResponse[0].status === 'error') {
    throw new ApiError(400, 'Failed to create Sales Order in Zoho CRM.');
  }

  console.log({
    message: '[ZohoOrderSync] Sales Order created successfully.',
    response: apiResponse,
  });

  return apiResponse;
};

const transformOrderToZohoPayload = (orderData) => {
  const cart = orderData.cart || [];
  console.log('orderData:', orderData);

  return {
    subject: `Order #${orderData.orderId || orderData.id || Date.now()}`,
    companyName: orderData.companyName || 'Individual',
    customerFirstName: orderData.name?.split(' ')[0] || 'Unknown',
    customerLastName: orderData.name?.split(' ')[1] || '',
    customerEmail: orderData.email,
    customerPhone: orderData.contact,
    customerDescription: `Order placed from ${orderData.companyName || 'Individual'} with products: ${cart
      ?.map(
        (item) =>
          `${item.title} (x${item.orderQuantity || item.quantity || 0})`
      )
      .join(', ') || 'N/A'
      }`,
    billingAddress: {
      street: orderData.street,
      city: orderData.city,
      state: orderData.state,
      zip: orderData.zip,
      country: orderData.country,
    },
    shippingAddress: {
      street: orderData.street,
      city: orderData.city,
      state: orderData.state,
      zip: orderData.zip,
      country: orderData.country,
    },
    items:
      cart?.map((item) => ({
        name: item.title,
        quantity: item?.orderQuantity ?? item?.quantity ?? 0,
        price: item.price,
        discount: item?.discount ?? 0,
      })) || [],
    leadSource: orderData.customerLeadSource || 'Website Order',
  };
};

async function synchronizeOrderToZoho(orderData) {
  try {
    const payload = transformOrderToZohoPayload(orderData);

    // Zoho createSalesOrder expects at least one item
    if (!payload.items?.length) {
      console.warn('[ZohoOrderSync] Skipping sync: no cart items');
      return;
    }

    await createSalesOrder(payload);
  } catch (error) {
    console.error(
      '[ZohoOrderSync] Failed to sync order to Zoho CRM:',
      error.message
    );
  }
}

module.exports = { synchronizeOrderToZoho };
