const { create } = require('ipfs-http-client');
const fs = require('fs');
const path = require('path');

class IPFSService {
  constructor() {
    // Initialize IPFS client
    this.client = create({
      host: process.env.IPFS_HOST || 'ipfs.infura.io',
      port: 5001,
      protocol: 'https',
      headers: {
        authorization: `Basic ${Buffer.from(
          `${process.env.INFURA_PROJECT_ID}:${process.env.INFURA_SECRET}`
        ).toString('base64')}`,
      },
    });
    
    this.gatewayUrl = process.env.IPFS_GATEWAY_URL || 'https://ipfs.io/ipfs';
  }
  
  /**
   * Upload a file to IPFS
   * @param {string} filePath Path to the file to upload
   * @param {string} [fileName] Optional custom file name
   * @returns {Promise<{success: boolean, hash: string, url: string, error: string}>}
   */
  async uploadFile(filePath, fileName = null) {
    try {
      const file = fs.readFileSync(filePath);
      const fileExtension = path.extname(filePath);
      const name = fileName || `document_${Date.now()}${fileExtension}`;
      
      const added = await this.client.add({
        path: name,
        content: file
      });
      
      const hash = added.cid.toString();
      
      return {
        success: true,
        hash,
        url: `${this.gatewayUrl}/${hash}`,
        fileName: name
      };
    } catch (error) {
      console.error('Error uploading to IPFS:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Upload a JSON object to IPFS
   * @param {Object} data JSON data to upload
   * @param {string} [fileName] Optional custom file name
   * @returns {Promise<{success: boolean, hash: string, url: string, error: string}>}
   */
  async uploadJSON(data, fileName = 'data.json') {
    try {
      const content = JSON.stringify(data);
      const added = await this.client.add({
        path: fileName,
        content: Buffer.from(content)
      });
      
      const hash = added.cid.toString();
      
      return {
        success: true,
        hash,
        url: `${this.gatewayUrl}/${hash}`,
        fileName
      };
    } catch (error) {
      console.error('Error uploading JSON to IPFS:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Get file from IPFS
   * @param {string} hash IPFS content hash
   * @returns {Promise<{success: boolean, data: Buffer, error: string}>}
   */
  async getFile(hash) {
    try {
      const chunks = [];
      
      for await (const chunk of this.client.cat(hash)) {
        chunks.push(chunk);
      }
      
      return {
        success: true,
        data: Buffer.concat(chunks)
      };
    } catch (error) {
      console.error('Error getting file from IPFS:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Get JSON data from IPFS
   * @param {string} hash IPFS content hash
   * @returns {Promise<{success: boolean, data: Object, error: string}>}
   */
  async getJSON(hash) {
    try {
      const result = await this.getFile(hash);
      
      if (!result.success) {
        return result;
      }
      
      const data = JSON.parse(result.data.toString());
      
      return {
        success: true,
        data
      };
    } catch (error) {
      console.error('Error getting JSON from IPFS:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }
  
  /**
   * Get the IPFS gateway URL for a hash
   * @param {string} hash IPFS content hash
   * @returns {string} Full URL to access the content via IPFS gateway
   */
  getGatewayUrl(hash) {
    return `${this.gatewayUrl}/${hash}`;
  }
}

// Create a singleton instance
const ipfsService = new IPFSService();

module.exports = ipfsService;
