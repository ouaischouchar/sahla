// Import vector icons for UI buttons
import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
// Import Audio module from Expo to handle recording and playing sounds
import { Audio } from 'expo-av';

// Import ImagePicker to select images from gallery or camera
import * as ImagePicker from 'expo-image-picker';

// Import React and hooks
import React, { useRef, useState } from 'react';

// Import React Native components
import { Alert, Dimensions, FlatList, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

// Import local images
import ahmed from "../../assets/ahmed.jpg";
import p1 from "../../assets/paint1.jpeg";

// Get the device width to use for styling messages and images
const { width } = Dimensions.get('window');

export default function ChatScreen() {
    const router = useRouter();
  // Store all chat messages in state
  const [messages, setMessages] = useState([
    { type: "text", sender: "ahmed", content: "Hey! How are you?" }, // text message from Ahmed
    { type: "text", sender: "user", content: "I'm good, thanks! You?" }, // text message from user
    { type: "text", sender: "ahmed", content: "I'm fine too 😄" }, // reply from Ahmed
    { type: "image", sender: "user", content: Image.resolveAssetSource(p1).uri }, // user sends an image
    { type: "text", sender: "user", content: "can you do something like that?" }, // text message from user
    { type: "text", sender: "ahmed", content: "yes of course i can" }, // text reply from Ahmed
  ]);

  // Store the current text input
  const [text, setText] = useState("");

  // Store the recording instance when user records audio
  const [recording, setRecording] = useState(null);

  // Store the image to show in fullscreen modal
  const [modalImage, setModalImage] = useState(null);

  // Store playback progress for each audio message
  const [audioInfo, setAudioInfo] = useState({});

  // Reference to the FlatList for scrolling
  const scrollRef = useRef(null);

  // Function to send text messages
  const sendMessage = () => {
    if (text.trim() === "") return; // Ignore empty messages
    // Add new text message to state
    setMessages([...messages, { type: "text", sender: "user", content: text }]);
    setText(""); // Clear input
    // Scroll to bottom after sending
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  // Function to pick an image from the gallery
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All, // allow all media types
      allowsEditing: true, // allow editing/cropping
      quality: 1, // highest quality
    });
    if (!result.canceled) {
      // Add image message to state
      setMessages([...messages, { type: "image", sender: "user", content: result.assets[0].uri }]);
      // Scroll to bottom
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Function to open camera and take a photo
  const openCamera = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true, // allow cropping
      quality: 1, // max quality
    });
    if (!result.canceled) {
      // Add image message to state
      setMessages([...messages, { type: "image", sender: "user", content: result.assets[0].uri }]);
      // Scroll to bottom
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Function to start recording audio
  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync(); // request microphone permission
      if (!permission.granted) return Alert.alert("Permission required", "Need audio permission to record");

      // Set audio mode for recording
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });

      // Create a new recording instance
      const newRecording = new Audio.Recording();
      await newRecording.prepareToRecordAsync(Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY); // prepare with high quality
      await newRecording.startAsync(); // start recording
      setRecording(newRecording); // store recording in state
    } catch (err) {
      console.error(err);
    }
  };

  // Function to stop recording audio
  const stopRecording = async () => {
    if (!recording) return; // do nothing if not recording
    try {
      await recording.stopAndUnloadAsync(); // stop and unload recording
      const uri = recording.getURI(); // get URI of recorded audio

      // Get duration of recording
      const { durationMillis } = await recording.createNewLoadedSoundAsync();

      // Add audio message to state
      setMessages([...messages, { type: "audio", sender: "user", content: uri, duration: durationMillis }]);
      setRecording(null); // reset recording
      // Scroll to bottom
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      console.error(err);
    }
  };

  // Function to play audio messages
  const playAudio = async (item) => {
    try {
      const { sound, status } = await Audio.Sound.createAsync({ uri: item.content }); // create sound instance
      // Initialize playback position in state
      setAudioInfo((prev) => ({ ...prev, [item.content]: 0 }));

      // Update playback position while audio plays
      sound.setOnPlaybackStatusUpdate((playbackStatus) => {
        if (playbackStatus.isLoaded) {
          setAudioInfo((prev) => ({ ...prev, [item.content]: playbackStatus.positionMillis / 1000 }));
        }
      });

      await sound.playAsync(); // play audio
    } catch (err) {
      console.error(err);
    }
  };

  // Function to render each message
  const renderMessage = ({ item }) => {
    const isUser = item.sender === "user"; // check if message is from user
    return (
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.ahmedBubble]}>
        {/* Text message */}
        {item.type === "text" && <Text style={styles.bubbleText}>{item.content}</Text>}

        {/* Image message */}
        {item.type === "image" && (
          <TouchableOpacity onPress={() => setModalImage(item.content)}>
            <Image source={{ uri: item.content }} style={styles.messageImage} />
          </TouchableOpacity>
        )}

        {/* Audio message */}
        {item.type === "audio" && (
          <TouchableOpacity style={styles.audioBubble} onPress={() => playAudio(item)}>
            <Ionicons name="play" size={20} color="#fff" />
            <Text style={{ color: "#fff", marginLeft: 5 }}>
              Voice Message {item.duration ? `(${Math.round(item.duration / 1000)}s)` : ""}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header with back button, avatar, online status, and name */}
      <View style={styles.header}>
        <Ionicons name="arrow-back" size={24} color="#000" onPress={() => router.push("/nav/nav1")} />
        <View style={styles.profileInfo}>
          <Image source={ahmed} style={styles.avatar} />
          <View style={styles.onlineDot} /> {/* small green dot to show online */}
          <Text style={styles.name}>Ahmed Salem</Text>
        </View>
      </View>

      {/* Chat messages */}
      <FlatList
        ref={scrollRef} // reference for scrolling
        data={messages} // messages array
        keyExtractor={(_, index) => index.toString()} // unique key for each message
        renderItem={renderMessage} // render function
        contentContainerStyle={{ padding: 10, paddingBottom: 80 }} // padding for list
      />

      {/* Fullscreen image modal */}
      <Modal visible={modalImage !== null} transparent={true} animationType="fade">
        <TouchableOpacity style={styles.modalContainer} onPress={() => setModalImage(null)}>
          <Image source={{ uri: modalImage }} style={styles.fullscreenImage} />
        </TouchableOpacity>
      </Modal>

      {/* Input bar */}
      <View style={styles.inputBar}>
        {/* Camera button */}
        <TouchableOpacity onPress={openCamera}>
          <Ionicons name="camera-outline" size={28} color="#000" />
        </TouchableOpacity>

        {/* Text input */}
        <TextInput
          placeholder="Message......"
          style={styles.input}
          value={text}
          onChangeText={setText}
        />

        {/* Right side icons: mic, gallery, add */}
        <View style={styles.rightIcons}>
          {/* Record audio button */}
          <TouchableOpacity onPressIn={startRecording} onPressOut={stopRecording}>
            <Ionicons name="mic-outline" size={28} color={recording ? "red" : "#000"} />
          </TouchableOpacity>

          {/* Pick image from gallery */}
          <TouchableOpacity onPress={pickImage} style={{ marginLeft: 10 }}>
            <Feather name="image" size={28} color="#000" />
          </TouchableOpacity>

          {/* Additional options */}
          <TouchableOpacity style={{ marginLeft: 10 }}>
            <Ionicons name="add-circle-outline" size={28} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Send message button */}
        <TouchableOpacity onPress={sendMessage} style={{ marginLeft: 10 }}>
          <Ionicons name="send" size={28} color="#0C3A2D" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Styles for the chat
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f0f0' }, // main container
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#e0e0e0',marginTop:40 }, // header styling
  profileInfo: { flexDirection: 'row', alignItems: 'center', marginLeft: 10 }, // avatar and name row
  avatar: { width: 40, height: 40, borderRadius: 20 }, // profile picture
  onlineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'green', position: 'absolute', left: 32, top: 32, borderWidth: 2, borderColor: '#fff' }, // green online dot
  name: { fontWeight: 'bold', fontSize: 16, marginLeft: 10 }, // contact name
  bubble: { borderRadius: 15, padding: 10, marginVertical: 5, maxWidth: width * 0.7 }, // generic message bubble
  ahmedBubble: { backgroundColor: '#3FC1C9', alignSelf: 'flex-start', color: '#fff' }, // Ahmed's messages
  userBubble: { backgroundColor: '#2F9C95', alignSelf: 'flex-end', color: '#fff' }, // User's messages
  bubbleText: { color: '#fff' }, // text color
  messageImage: { width: width * 0.6, height: 150, borderRadius: 10, marginVertical: 5 }, // image in bubble
  audioBubble: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#35A39B', padding: 10, borderRadius: 10 }, // audio bubble style
  inputBar: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#dcdcdc' }, // bottom input bar
  input: { flex: 1, backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 15, height: 40, marginHorizontal: 10 }, // text input style
  rightIcons: { flexDirection: 'row', alignItems: 'center' }, // container for mic, gallery, add
  modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' }, // full-screen modal background
  fullscreenImage: { width: width, height: width, resizeMode: 'contain' }, // full-screen image
});
