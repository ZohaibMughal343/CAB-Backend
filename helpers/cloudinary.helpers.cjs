const cloudinary = require('cloudinary');

const _cloudinary = cloudinary.v2;

class Cloudinary {
  #isConfigured = false;

  constructor(config) {
    if (Cloudinary.instance) {
      return Cloudinary.instance;
    }

    if (!config) {
      throw new Error('Cloudinary config is required for initialization');
    }

    this.#configure(config);
    Cloudinary.instance = this;
  }

  #configure(config) {
    const { cloud_name, api_key, api_secret } = config;

    if (!cloud_name || !api_key || !api_secret) {
      throw new Error('Missing required Cloudinary credentials');
    }

    _cloudinary.config({ cloud_name, api_key, api_secret });
    this.#isConfigured = true;
  }

  static getInstance(config) {
    if (!Cloudinary.instance) {
      new Cloudinary(config);
    }
    return _cloudinary;
  }

  static resetInstance() {
    Cloudinary.instance = null;
  }

  get isConfigured() {
    return this.#isConfigured;
  }
}

module.exports = { Cloudinary };