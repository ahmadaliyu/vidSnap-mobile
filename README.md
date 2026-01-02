# Video Extractor Mobile

A beautiful and simple Expo Go app for extracting video information and downloading videos from social media platforms like YouTube, TikTok, Instagram, and more.

## Features

- 🎬 Extract video information from social media URLs
- 📥 Download videos directly to your device
- 🎨 Beautiful, modern UI with gradient effects
- 📊 Display video metadata (title, author, duration, views, thumbnail)
- 🔄 Real-time download progress tracking
- 📱 Works with Expo Go (no native build required)

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- Expo Go app on your iOS/Android device

## Installation

1. Install dependencies:

```bash
npm install
```

or

```bash
yarn install
```

## Running the App

1. Start the Expo development server:

```bash
npm start
```

or

```bash
expo start
```

2. Scan the QR code with:
   - **iOS**: Use the Camera app
   - **Android**: Use the Expo Go app

3. The app will open in Expo Go on your device

## Development Mode

The app is currently in development mode and returns mock data. To test:

1. Paste any URL in the input field
2. Tap "Get Video Info"
3. View the sample video information
4. Tap "Download Video" to simulate a download

## API Integration

To connect to a real API:

1. Open `api/videoApi.js`
2. Replace `API_ENDPOINT` with your actual API endpoint
3. Update the API request format if needed
4. Remove or modify the `__DEV__` check to enable production mode

### Expected API Response Format

```json
{
  "title": "Video Title",
  "duration": 120,
  "author": "Channel Name",
  "thumbnail": "https://example.com/thumbnail.jpg",
  "platform": "YouTube",
  "description": "Video description",
  "viewCount": 114129,
  "downloadUrl": "https://example.com/video.mp4"
}
```

## Project Structure

```
video-extractor-mobile/
├── App.js              # Main app component with UI
├── api/
│   └── videoApi.js     # API and download logic
├── assets/             # App icons and splash screens
├── app.json            # Expo configuration
├── package.json        # Dependencies
└── README.md           # This file
```

## Customization

### Colors

The app uses a purple gradient theme. To customize colors, edit the `styles` object in `App.js`:

- Header gradient: `colors={['#667eea', '#764ba2']}`
- Primary button: `backgroundColor: '#667eea'`
- Download button: `backgroundColor: '#10b981'`

### Supported Platforms

Currently configured for:
- YouTube
- TikTok
- Instagram
- Facebook
- Twitter/X

Add your API backend to support actual extraction from these platforms.

## Troubleshooting

### "Expo Go" is not installed
Download Expo Go from the App Store (iOS) or Google Play Store (Android).

### Network errors
Make sure your phone and computer are on the same network.

### API errors
Check that your API endpoint is correctly configured in `api/videoApi.js`.

## License

MIT

## Support

For issues or questions, please open an issue on the project repository.
