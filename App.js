import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
  ActivityIndicator,
  Alert,
  Dimensions,
  Clipboard,
  Platform,
  Linking,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { VideoView, useVideoPlayer } from 'expo-video';
import { MaterialIcons, Ionicons } from '@expo/vector-icons';
import { fetchVideoInfo, downloadVideo, getStreamUrl } from './api/videoApi';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';

const { width } = Dimensions.get('window');

export default function App() {
  const [url, setUrl] = useState('');
  const [videoInfo, setVideoInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [showPlayer, setShowPlayer] = useState(false);
  const [playerLoading, setPlayerLoading] = useState(false);
  const [cachedVideoUri, setCachedVideoUri] = useState(null);
  
  // Initialize video player with empty source
  const player = useVideoPlayer(null);
  
  // Update player source when showPlayer or url changes
  useEffect(() => {
    const loadVideo = async () => {
      if (showPlayer && url && videoInfo) {
        try {
          setPlayerLoading(true);
          
          // Check if we already have a cached video
          if (cachedVideoUri) {
            console.log('Playing cached video:', cachedVideoUri);
            await player.replaceAsync(cachedVideoUri);
            player.play();
            setPlayerLoading(false);
            return;
          }
          
          // Download video for playback
          console.log('Downloading video for playback...');
          const tempFilename = `temp_preview_${Date.now()}.mp4`;
          const fileUri = await downloadVideo(url, tempFilename, (progress) => {
            console.log('Download progress:', Math.round(progress * 100) + '%');
          });
          
          console.log('Video downloaded, loading player:', fileUri);
          setCachedVideoUri(fileUri);
          await player.replaceAsync(fileUri);
          player.play();
          setPlayerLoading(false);
        } catch (error) {
          console.error('Error loading video:', error);
          setPlayerLoading(false);
          Alert.alert('Error', 'Failed to load video: ' + error.message);
        }
      } else {
        player.pause();
        setPlayerLoading(false);
      }
    };
    
    loadVideo();
  }, [showPlayer, url, videoInfo]);

  const handlePaste = async () => {
    const text = await Clipboard.getString();
    setUrl(text);
  };

  const handleGetInfo = async () => {
    if (!url.trim()) {
      Alert.alert('Error', 'Please enter a video URL');
      return;
    }

    setLoading(true);
    setVideoInfo(null);
    setShowPlayer(false); // Close player when getting new video info
    setCachedVideoUri(null); // Clear cached video

    try {
      const info = await fetchVideoInfo(url);
      setVideoInfo(info);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch video information. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!url.trim()) {
      Alert.alert('Error', 'No video URL available');
      return;
    }

    setDownloading(true);
    setDownloadProgress(0);

    try {
      const filename = `video_${Date.now()}.mp4`;
      const fileUri = await downloadVideo(url, filename, (progress) => {
        setDownloadProgress(progress);
      });
      
      console.log('Video downloaded successfully to:', fileUri);
      
      // Verify file exists and has size
      const FileSystem = require('expo-file-system/legacy');
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      console.log('Downloaded file info:', fileInfo);
      
      if (!fileInfo.exists) {
        throw new Error('File was not saved properly');
      }
      
      if (fileInfo.size < 1000) {
        throw new Error('Downloaded file is too small or corrupted');
      }
      
      // Request permission to save to Photos
      const { status } = await MediaLibrary.requestPermissionsAsync();
      
      if (status === 'granted') {
        try {
          console.log('Saving to Photos library...');
          
          // Create asset in Photos library
          const asset = await MediaLibrary.createAssetAsync(fileUri);
          console.log('Asset created successfully:', asset.id);
          
          // Try to organize in album
          try {
            const albums = await MediaLibrary.getAlbumsAsync();
            let album = albums.find(a => a.title === 'Video Extractor');
            
            if (album) {
              await MediaLibrary.addAssetsToAlbumAsync([asset], album, false);
            } else {
              await MediaLibrary.createAlbumAsync('Video Extractor', asset, false);
            }
            console.log('Added to Video Extractor album');
          } catch (albumErr) {
            console.log('Could not create album, but video is saved:', albumErr.message);
          }
          
          Alert.alert(
            '✅ Success!',
            'Video has been saved to your Photos library',
            [{ text: 'OK' }]
          );
          
        } catch (saveError) {
          console.error('MediaLibrary save error:', saveError);
          
          // Fallback to share sheet
          Alert.alert(
            '⚠️ Cannot Save to Photos',
            'Would you like to share the video? You can then save it to Photos or Files from the share menu.',
            [
              {
                text: 'Share Video',
                onPress: async () => {
                  try {
                    const isAvailable = await Sharing.isAvailableAsync();
                    if (isAvailable) {
                      await Sharing.shareAsync(fileUri, {
                        mimeType: 'video/mp4',
                        dialogTitle: 'Save Video'
                      });
                    } else {
                      Alert.alert('Error', 'Sharing is not available');
                    }
                  } catch (err) {
                    Alert.alert('Error', 'Could not share: ' + err.message);
                  }
                }
              },
              {
                text: 'Cancel',
                style: 'cancel'
              }
            ]
          );
        }
      } else {
        // No permission, offer share option
        Alert.alert(
          '📥 Download Complete',
          'Photos permission is required to save videos. Would you like to share the video instead?',
          [
            {
              text: 'Share Video',
              onPress: async () => {
                try {
                  const isAvailable = await Sharing.isAvailableAsync();
                  if (isAvailable) {
                    await Sharing.shareAsync(fileUri, {
                      mimeType: 'video/mp4',
                      dialogTitle: 'Save Video'
                    });
                  }
                } catch (err) {
                  Alert.alert('Error', 'Could not share: ' + err.message);
                }
              }
            },
            {
              text: 'Grant Permission',
              onPress: async () => {
                const { status: newStatus } = await MediaLibrary.requestPermissionsAsync();
                if (newStatus === 'granted') {
                  // Retry save
                  try {
                    const asset = await MediaLibrary.createAssetAsync(fileUri);
                    Alert.alert('✅ Success!', 'Video saved to Photos');
                  } catch (err) {
                    Alert.alert('Error', 'Could not save: ' + err.message);
                  }
                }
              }
            },
            {
              text: 'Cancel',
              style: 'cancel'
            }
          ]
        );
      }
      
    } catch (error) {
      console.error('Download failed:', error);
      Alert.alert(
        '❌ Download Failed',
        error.message || 'Could not download video. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setDownloading(false);
      setDownloadProgress(0);
    }
  };

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatViews = (count) => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      
      {/* Header with Gradient */}
      <LinearGradient
        colors={['#0F172A', '#1E293B', '#334155']}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <Ionicons name="videocam" size={26} color="#fff" />
          <Text style={styles.headerTitle}>VidSnap</Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* URL Input Section */}
        <View style={styles.inputSection}>
          <Text style={styles.label}>Video URL</Text>
          <Text style={styles.sublabel}>Paste any video link below</Text>
          <View style={styles.inputRow}>
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <Ionicons name="link" size={18} color="#0EA5E9" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="https://youtube.com/watch?v=..."
                  placeholderTextColor="#9ca3af"
                  value={url}
                  onChangeText={setUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </View>
            </View>
            <TouchableOpacity style={styles.pasteButton} onPress={handlePaste}>
              <MaterialIcons name="content-paste" size={22} color="#fff" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            style={styles.button}
            onPress={handleGetInfo}
            disabled={loading}
          >
            <View style={styles.buttonContent}>
              <Ionicons name="search" size={18} color="#fff" />
              <Text style={styles.buttonText}>Get Video Info</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Loading Overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color="#0EA5E9" size="large" />
          </View>
        )}

        {/* Video Info Section */}
        {videoInfo && (
          <View style={styles.videoCard}>
            {/* Thumbnail with overlay OR Video Player */}
            <View style={styles.thumbnailContainer}>
              {showPlayer ? (
                // Video Player replaces thumbnail
                <View style={styles.playerInThumbnail}>
                  {playerLoading && (
                    <View style={styles.playerLoading}>
                      <ActivityIndicator color="#fff" size="large" />
                      <Text style={styles.playerLoadingText}>Loading video...</Text>
                    </View>
                  )}
                  <VideoView
                    player={player}
                    style={styles.videoPlayer}
                    allowsFullscreen
                    allowsPictureInPicture
                    nativeControls
                  />
                  {/* Close button overlay */}
                  <TouchableOpacity 
                    style={styles.closeIconButton}
                    onPress={() => setShowPlayer(false)}
                  >
                    <View style={styles.closeIconCircle}>
                      <Ionicons name="close" size={20} color="#fff" />
                    </View>
                  </TouchableOpacity>
                </View>
              ) : (
                // Thumbnail with play button overlay
                videoInfo.thumbnail && (
                  <>
                    <Image
                      source={{ uri: videoInfo.thumbnail }}
                      style={styles.thumbnail}
                      resizeMode="cover"
                    />
                    <LinearGradient
                      colors={['transparent', 'rgba(0,0,0,0.7)']}
                      style={styles.thumbnailGradient}
                    />
                    <TouchableOpacity 
                      style={styles.playButtonOverlay}
                      onPress={() => setShowPlayer(true)}
                    >
                      <View style={styles.playButton}>
                        <Ionicons name="play" size={32} color="#fff" style={styles.playButtonIconStyle} />
                      </View>
                    </TouchableOpacity>
                    <View style={styles.durationBadge}>
                      <Ionicons name="time-outline" size={14} color="#fff" />
                      <Text style={styles.durationText}>{formatDuration(videoInfo.duration)}</Text>
                    </View>
                  </>
                )
              )}
            </View>

            {/* Video Details */}
            <View style={styles.videoDetails}>
              <View style={styles.videoHeader}>
                <View style={styles.platformBadge}>
                  <Text style={styles.platformText}>{videoInfo.platform}</Text>
                </View>
              </View>

              <Text style={styles.videoTitle}>{videoInfo.title}</Text>
              
              <View style={styles.authorRow}>
                <Ionicons name="person-outline" size={16} color="#0EA5E9" />
                <Text style={styles.author}>{videoInfo.author}</Text>
              </View>

              {videoInfo.description && (
                <Text style={styles.description} numberOfLines={2}>
                  {videoInfo.description}
                </Text>
              )}

              {/* Stats Row */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="eye-outline" size={20} color="#0EA5E9" />
                  <View style={styles.statTextContainer}>
                    <Text style={styles.statLabel}>Views</Text>
                    <Text style={styles.statValue}>{formatViews(videoInfo.viewCount)}</Text>
                  </View>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statItem}>
                  <MaterialIcons name="high-quality" size={20} color="#0EA5E9" />
                  <View style={styles.statTextContainer}>
                    <Text style={styles.statLabel}>Quality</Text>
                    <Text style={styles.statValue}>HD</Text>
                  </View>
                </View>
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                {/* Download Button */}
                <TouchableOpacity
                  style={[styles.downloadButton, downloading && styles.buttonDisabled]}
                  onPress={handleDownload}
                  disabled={downloading}
                >
                  {downloading ? (
                    <View style={styles.downloadingContainer}>
                      <ActivityIndicator color="#fff" size="small" />
                      <Text style={styles.downloadButtonText}>
                        Downloading... {Math.round(downloadProgress * 100)}%
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.buttonContent}>
                      <Ionicons name="download-outline" size={20} color="#fff" />
                      <Text style={styles.downloadButtonText}>Download Video</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Empty State */}
        {!videoInfo && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="cloud-download-outline" size={48} color="#0EA5E9" />
            </View>
            <Text style={styles.emptyText}>Ready to Download</Text>
            <Text style={styles.emptySubtext}>
              Paste a video URL above to extract information and download high-quality videos
            </Text>
            <View style={styles.supportedPlatforms}>
              <Text style={styles.supportedTitle}>Supported Platforms</Text>
              <View style={styles.platformIcons}>
                <View style={styles.platformIcon}>
                  <Text style={styles.platformEmoji}>▶️</Text>
                  <Text style={styles.platformName}>YouTube</Text>
                </View>
                <View style={styles.platformIcon}>
                  <Text style={styles.platformEmoji}>📱</Text>
                  <Text style={styles.platformName}>TikTok</Text>
                </View>
                <View style={styles.platformIcon}>
                  <Text style={styles.platformEmoji}>📷</Text>
                  <Text style={styles.platformName}>Instagram</Text>
                </View>
                <View style={styles.platformIcon}>
                  <Text style={styles.platformEmoji}>🎬</Text>
                  <Text style={styles.platformName}>More</Text>
                </View>
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
    position: 'relative',
  },
  header: {
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  headerIcon: {
    fontSize: 24,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
  },
  inputSection: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 3,
  },
  sublabel: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  inputContainer: {
    flex: 1,
    position: 'relative',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#e2e8f0',
  },
  inputIcon: {
    fontSize: 16,
    marginLeft: 14,
  },
  input: {
    flex: 1,
    padding: 14,
    fontSize: 14,
    color: '#1e293b',
  },
  pasteButton: {
    backgroundColor: '#0EA5E9',
    borderRadius: 12,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  pasteButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: '700',
  },
  button: {
    backgroundColor: '#0EA5E9',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonIcon: {
    fontSize: 16,
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  videoCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
    marginBottom: 20,
  },
  thumbnailContainer: {
    position: 'relative',
    width: '100%',
    height: 220,
  },
  thumbnail: {
    width: '100%',
    height: 220,
    backgroundColor: '#e2e8f0',
  },
  thumbnailGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  durationBadge: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  durationText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  playButtonOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 3,
  },
  playButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(14, 165, 233, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  playButtonIconStyle: {
    marginLeft: 3,
  },
  playerInThumbnail: {
    width: '100%',
    height: 220,
    backgroundColor: '#000',
    position: 'relative',
  },
  closeIconButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 20,
  },
  closeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  closeIconText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  videoDetails: {
    padding: 20,
  },
  videoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  videoTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 14,
    lineHeight: 26,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 12,
    gap: 8,
  },
  author: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '500',
    flex: 1,
  },
  platformBadge: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  platformText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  description: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statTextContainer: {
    flex: 1,
  },
  statIcon: {
    fontSize: 20,
  },
  statDivider: {
    width: 1,
    backgroundColor: '#e2e8f0',
    marginHorizontal: 16,
  },
  statLabel: {
    fontSize: 11,
    color: '#94a3b8',
    marginBottom: 3,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  actionButtons: {
    gap: 12,
  },
  closeButton: {
    backgroundColor: '#ef4444',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  watchButton: {
    backgroundColor: '#6366f1',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  watchIcon: {
    fontSize: 18,
  },
  watchButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  downloadButton: {
    backgroundColor: '#0EA5E9',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0EA5E9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  playerContainer: {
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#000',
    position: 'relative',
  },
  playerLoading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    zIndex: 10,
  },
  playerLoadingText: {
    color: '#fff',
    marginTop: 12,
    fontSize: 14,
  },
  videoPlayer: {
    width: '100%',
    height: 220,
  },
  downloadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  downloadIcon: {
    fontSize: 18,
  },
  downloadButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  emptyState: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 5,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 36,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 10,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    paddingHorizontal: 10,
  },
  supportedPlatforms: {
    width: '100%',
    marginTop: 12,
  },
  supportedTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 14,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  platformIcons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 10,
  },
  platformIcon: {
    alignItems: 'center',
  },
  platformEmoji: {
    fontSize: 24,
    marginBottom: 6,
  },
  platformName: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    backgroundColor: 'transparent',
  },
});
