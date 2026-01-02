# Video Extractor Mobile - Project Context

## Project Overview
This is an Expo Go React Native app for extracting video information and downloading videos from social media platforms.

## Tech Stack
- React Native with Expo (managed workflow)
- JavaScript (not TypeScript)
- expo-file-system for downloads
- expo-linear-gradient for UI effects

## Key Features
- Video URL input and information extraction
- Beautiful, modern UI with gradients and cards
- Download functionality with progress tracking
- Mock API responses for development

## Development Guidelines
- Keep UI simple and modern
- Use functional components with hooks
- Follow React Native best practices
- Test with Expo Go before building native apps
- API endpoint is configurable in `api/videoApi.js`

## File Structure
- `App.js` - Main UI component
- `api/videoApi.js` - API integration and download logic
- `app.json` - Expo configuration
- Mock data is returned when `__DEV__` is true
