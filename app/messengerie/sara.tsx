import { Feather, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import { Alert, Dimensions, FlatList, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import sara from "../../assets/sara.avif";
import p1 from "../../assets/paint1.jpeg";
const { width } = Dimensions.get('window');

export default function ChatScreen() {
    const router = useRouter();
  const [messages, setMessages] = useState([
    { type: "text", sender: "sara", content: "Hey! How are you?" },
    { type: "text", sender: "user", content: "I'm good, thanks! You?" },
    { type: "text", sender: "sara", content: "I'm fine too 😄" },
    { type: "image", sender: "user", content: Image.resolveAssetSource(p1).uri },
    { type: "text", sender: "user", content: "can you do something like that?" },
    { type: "text", sender: "sara", content: "yes of course i can" },
  ]);
  const [text, setText] = useState("");
  const [recording, setRecording] = useState(null);
  const [modalImage, setModalImage] = useState(null);
  const [audioInfo, setAudioInfo] = useState({}); // to store audio duration/progress
  const scrollRef = useRef(null);

  // Send Text Message
  const sendMessage = () => {
    if (text.trim() === "") return;
    setMessages([...messages, { type: "text", sender: "user", content: text }]);
    setText("");
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  // Pick Image from Gallery
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsEditing: true,
      quality: 1,
    });
    if (!result.canceled) {
      setMessages([...messages, { type: "image", sender: "user", content: result.assets[0].uri }]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Open Camera
  const openCamera = async () => {
    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 1,
    });
    if (!result.canceled) {
      setMessages([...messages, { type: "image", sender: "user", content: result.assets[0].uri }]);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  // Record Voice
  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) return Alert.alert("Permission required", "Need audio permission to record");
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const newRecording = new Audio.Recording();
      await newRecording.prepareToRecordAsync(Audio.RECORDING_OPTIONS_PRESET_HIGH_QUALITY);
      await newRecording.startAsync();
      setRecording(newRecording);
    } catch (err) {
      console.error(err);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      const { durationMillis } = await recording.createNewLoadedSoundAsync();
      setMessages([...messages, { type: "audio", sender: "user", content: uri, duration: durationMillis }]);
      setRecording(null);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (err) {
      console.error(err);
    }
  };

  // Play audio and show duration
  const playAudio = async (item) => {
    try {
      const { sound, status } = await Audio.Sound.createAsync({ uri: item.content });
      setAudioInfo((prev) => ({ ...prev, [item.content]: 0 }));
      sound.setOnPlaybackStatusUpdate((playbackStatus) => {
        if (playbackStatus.isLoaded) {
          setAudioInfo((prev) => ({ ...prev, [item.content]: playbackStatus.positionMillis / 1000 }));
        }
      });
      await sound.playAsync();
    } catch (err) {
      console.error(err);
    }
  };

  // Render message bubble
  const renderMessage = ({ item }) => {
    const isUser = item.sender === "user";
    return (
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.saraBubble]}>
        {item.type === "text" && <Text style={styles.bubbleText}>{item.content}</Text>}

        {item.type === "image" && (
          <TouchableOpacity onPress={() => setModalImage(item.content)}>
            <Image source={{ uri: item.content }} style={styles.messageImage} />
          </TouchableOpacity>
        )}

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
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="arrow-back" size={24} color="#000" onPress={()=>router.push("/nav/nav1")}/>
        <View style={styles.profileInfo}>
          <Image source={sara} style={styles.avatar} />
          <View style={styles.onlineDot} />
          <Text style={styles.name}>Sara Lee</Text>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={scrollRef}
        data={messages}
        keyExtractor={(_, index) => index.toString()}
        renderItem={renderMessage}
        contentContainerStyle={{ padding: 10, paddingBottom: 80 }}
      />

      {/* Fullscreen Image Modal */}
      <Modal visible={modalImage !== null} transparent={true} animationType="fade">
        <TouchableOpacity style={styles.modalContainer} onPress={() => setModalImage(null)}>
          <Image source={{ uri: modalImage }} style={styles.fullscreenImage} />
        </TouchableOpacity>
      </Modal>

      {/* Input Bar */}
      <View style={styles.inputBar}>
        <TouchableOpacity onPress={openCamera}>
          <Ionicons name="camera-outline" size={28} color="#000" />
        </TouchableOpacity>

        <TextInput
          placeholder="Message......"
          style={styles.input}
          value={text}
          onChangeText={setText}
        />

        <View style={styles.rightIcons}>
          <TouchableOpacity
            onPressIn={startRecording}
            onPressOut={stopRecording}
          >
            <Ionicons name="mic-outline" size={28} color={recording ? "red" : "#000"} />
          </TouchableOpacity>

          <TouchableOpacity onPress={pickImage} style={{ marginLeft: 10 }}>
            <Feather name="image" size={28} color="#000" />
          </TouchableOpacity>

          <TouchableOpacity style={{ marginLeft: 10 }}>
            <Ionicons name="add-circle-outline" size={28} color="#000" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity onPress={sendMessage} style={{ marginLeft: 10 }}>
          <Ionicons name="send" size={28} color="#0C3A2D" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f0f0f0' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#e0e0e0' ,marginTop:40 },
  profileInfo: { flexDirection: 'row', alignItems: 'center', marginLeft: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  onlineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'green', position: 'absolute', left: 32, top: 32, borderWidth: 2, borderColor: '#fff' },
  name: { fontWeight: 'bold', fontSize: 16, marginLeft: 10 },
  bubble: { borderRadius: 15, padding: 10, marginVertical: 5, maxWidth: width * 0.7 },
  saraBubble: { backgroundColor: '#3FC1C9', alignSelf: 'flex-start', color: '#fff' },
  userBubble: { backgroundColor: '#2F9C95', alignSelf: 'flex-end', color: '#fff' },
  bubbleText: { color: '#fff' },
  messageImage: { width: width * 0.6, height: 150, borderRadius: 10, marginVertical: 5 }, // removed any border
  audioBubble: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#35A39B', padding: 10, borderRadius: 10 },
  inputBar: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: '#dcdcdc' },
  input: { flex: 1, backgroundColor: '#fff', borderRadius: 20, paddingHorizontal: 15, height: 40, marginHorizontal: 10 },
  rightIcons: { flexDirection: 'row', alignItems: 'center' },
  modalContainer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  fullscreenImage: { width: width, height: width, resizeMode: 'contain' },
});
