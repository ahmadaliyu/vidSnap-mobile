/**
 * Video API Module
 * Fetches video information from social media platforms
 */

// Use your computer's local IP address instead of localhost
// This allows your mobile device to reach the API server
const BASE_URL = 'http://172.20.10.2:3000';

/**
 * Fetches video information from a URL
 * @param {string} videoUrl - The video URL from social media
 * @returns {Promise<Object>} Video information object
 */
export const fetchVideoInfo = async (videoUrl) => {
  try {
    // Call the info endpoint with URL as query parameter
    const infoUrl = `${BASE_URL}/info?url=${encodeURIComponent(videoUrl)}`;
    
    const response = await fetch(infoUrl, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching video info:', error);
    throw error;
  }
};

/**
 * Downloads video to device using stream endpoint with progress tracking
 * @param {string} videoUrl - The original video URL to download
 * @param {string} filename - The filename to save as
 * @param {Function} onProgress - Progress callback (receives value 0-1)
 * @returns {Promise<string>} Local file URI
 */
export const downloadVideo = async (videoUrl, filename, onProgress) => {
  // Import from legacy to avoid deprecation warning
  const { createDownloadResumable, documentDirectory, getInfoAsync } = require('expo-file-system/legacy');
  
  try {
    console.log('Starting download for:', videoUrl);
    
    const fileUri = `${documentDirectory}${filename}`;
    const streamUrl = `${BASE_URL}/stream?url=${encodeURIComponent(videoUrl)}`;
    
    console.log('Stream URL:', streamUrl);
    
    if (onProgress) onProgress(0.05);
    
    // Create download resumable with progress tracking
    const downloadResumable = createDownloadResumable(
      streamUrl,
      fileUri,
      {},
      (downloadProgress) => {
        const { totalBytesWritten, totalBytesExpectedToWrite } = downloadProgress;
        if (totalBytesExpectedToWrite > 0) {
          const progress = totalBytesWritten / totalBytesExpectedToWrite;
          console.log(`Download progress: ${Math.round(progress * 100)}%`);
          if (onProgress) onProgress(progress);
        }
      }
    );
    
    // Start download
    const result = await downloadResumable.downloadAsync();
    
    console.log('Download complete:', result.uri);
    
    // Verify file was written correctly
    const fileInfo = await getInfoAsync(result.uri);
    console.log('File info:', fileInfo);
    
    if (!fileInfo.exists) {
      throw new Error('File was not saved properly');
    }
    
    if (fileInfo.size === 0) {
      throw new Error('Saved file is empty');
    }
    
    if (fileInfo.size < 1000) {
      throw new Error('File too small, possibly an error response');
    }
    
    console.log('Video saved successfully!');
    console.log('File size:', fileInfo.size, 'bytes');
    
    if (onProgress) onProgress(1.0);
    
    return result.uri;
    
  } catch (error) {
    console.error('Download error:', error);
    throw error;
  }
};

/**
 * Get streaming URL for video
 * @param {string} videoUrl - The original video URL
 * @returns {string} Streaming URL
 */
export const getStreamUrl = (videoUrl) => {
  return `${BASE_URL}/stream?url=${encodeURIComponent(videoUrl)}`;
};
