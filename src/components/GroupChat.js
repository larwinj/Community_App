import React, { useEffect, useState, useRef } from 'react';
import '../assests/GroupChat.css';
import { Paperclip, Mic, Send, Download, Play, Pause, Image, FileText, Video } from 'lucide-react';
import { auth, database } from './firebaseAuth';
import { 
  addDoc, 
  collection, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  orderBy, 
  query, 
  updateDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useNavigate } from 'react-router-dom';

function GroupChat() {
  const [msg, setMsg] = useState('');
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [update, setUpdate] = useState(false);
  const [editId, setEditId] = useState('');
  const [contextMenu, setContextMenu] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [playingAudio, setPlayingAudio] = useState(null);
  const [attachmentPreview, setAttachmentPreview] = useState(null);
  
  const messagesEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const navigate = useNavigate();
  
  const ref = collection(database, 'message');

  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged(currentUser => {
      if (currentUser) {
        setUser(currentUser);
      } else {
        navigate('/login');
      }
    });

    const q = query(ref, orderBy('date', 'asc'));
    const unsubscribeSnapshot = onSnapshot(q, (snapshot) => {
      const updatedMessages = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      setMessages(updatedMessages);
      scrollToBottom();
    });

    return () => {
      unsubscribeAuth();
      unsubscribeSnapshot();
    };
  }, [navigate]);

  useEffect(() => {
    // Adjust textarea height dynamically
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto'; // Reset height
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`; // Set height to content or max 120px
    }
  }, [msg]);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp || !timestamp.toDate) return '';
    const date = timestamp.toDate();
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const generateId = () => Date.now().toString();

  const handleSend = async () => {
    if (!msg.trim() && !audioBlob && !attachmentPreview) return;
    
    const displayName = user.displayName || user.email.split('@')[0];
    
    if (update) {
      const editRef = doc(database, 'message', editId);
      await updateDoc(editRef, { 
        message: msg, 
        date: serverTimestamp(),
        edited: true 
      });
      setUpdate(false);
      setMsg('');
      setEditId('');
    } else {
      let newMessage = {
        name: displayName,
        uid: user.uid,
        date: serverTimestamp(),
        edited: false
      };

      if (audioBlob) {
        newMessage = {
          ...newMessage,
          type: 'audio',
          message: 'Voice message',
          duration: '0:05'
        };
        setAudioBlob(null);
      } else if (attachmentPreview) {
        newMessage = {
          ...newMessage,
          type: attachmentPreview.type,
          fileName: attachmentPreview.name,
          fileSize: attachmentPreview.size,
          message: msg || attachmentPreview.name
        };
        setAttachmentPreview(null);
      } else {
        newMessage = {
          ...newMessage,
          type: 'text',
          message: msg
        };
      }

      await addDoc(ref, newMessage);
      setMsg('');
    }
    scrollToBottom();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (msg.trim() || audioBlob || attachmentPreview) {
        handleSend();
      }
    }
  };

  const handleContextMenu = (event, msgObj) => {
    event.preventDefault();
    setContextMenu({
      mouseX: event.clientX - 2,
      mouseY: event.clientY - 4,
      message: msgObj,
    });
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  const handleEdit = () => {
    if (contextMenu.message.type === 'text') {
      setUpdate(true);
      setMsg(contextMenu.message.message);
      setEditId(contextMenu.message.id);
    }
    closeContextMenu();
  };

  const handleDeleteMsg = async () => {
    await deleteDoc(doc(database, 'message', contextMenu.message.id));
    closeContextMenu();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(contextMenu.message.message || contextMenu.message.fileName);
    closeContextMenu();
  };

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/login');
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        setAudioBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      alert('Microphone access denied or not available');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const toggleAudioPlayback = (audioUrl, messageId) => {
    if (playingAudio === messageId) {
      setPlayingAudio(null);
    } else {
      setPlayingAudio(messageId);
      setTimeout(() => setPlayingAudio(null), 3000);
    }
  };

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const fileUrl = URL.createObjectURL(file);
    let fileType = 'file';
    
    if (file.type.startsWith('image/')) fileType = 'image';
    else if (file.type.startsWith('video/')) fileType = 'video';
    else if (file.type.startsWith('audio/')) fileType = 'audio';

    setAttachmentPreview({
      name: file.name,
      size: file.size,
      type: fileType,
      url: fileUrl,
      file: file
    });
  };

  const removeAttachment = () => {
    setAttachmentPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getFileIcon = (type) => {
    switch (type) {
      case 'image': return <Image className="w-4 h-4" />;
      case 'video': return <Video className="w-4 h-4" />;
      case 'audio': return <Mic className="w-4 h-4" />;
      default: return <FileText className="w-4 h-4" />;
    }
  };

  const renderMessage = (msgObj) => {
    const isCurrentUser = msgObj.uid === user.uid;
    
    const renderMessageContent = () => {
      switch (msgObj.type) {
        case 'text':
        default:
          return (
            <div className="message-body">
              {msgObj.message}
              {msgObj.edited && <span className="edited-indicator"> (edited)</span>}
            </div>
          );
        
        case 'image':
          return (
            <div className="media-message">
              {msgObj.fileUrl && (
                <img 
                  src={msgObj.fileUrl} 
                  alt={msgObj.fileName}
                  className="media-image"
                />
              )}
              {msgObj.message && msgObj.message !== msgObj.fileName && (
                <div className="message-body">{msgObj.message}</div>
              )}
            </div>
          );
        
        case 'video':
          return (
            <div className="media-message">
              {msgObj.fileUrl && (
                <video 
                  src={msgObj.fileUrl} 
                  controls 
                  className="media-video"
                />
              )}
              <div className="file-info">
                <span className="file-name">{msgObj.fileName}</span>
              </div>
            </div>
          );
        
        case 'audio':
          return (
            <div className="audio-message">
              <button 
                className="audio-play-button"
                onClick={() => toggleAudioPlayback(msgObj.audioUrl, msgObj.id)}
              >
                {playingAudio === msgObj.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <div className="audio-waveform"></div>
              <span className="audio-duration">{msgObj.duration || '0:05'}</span>
            </div>
          );
        
        case 'file':
          return (
            <div className="file-message">
              <div className="file-icon">
                {getFileIcon(msgObj.type)}
              </div>
              <div className="file-details">
                <div className="file-name">{msgObj.fileName}</div>
                <div className="file-size">{formatFileSize(msgObj.fileSize)}</div>
              </div>
              <button className="download-button">
                <Download className="w-4 h-4" />
              </button>
            </div>
          );
      }
    };

    return (
      <div
        key={msgObj.id}
        className={`message-wrapper ${isCurrentUser ? 'right' : 'left'}`}
        onContextMenu={(e) => handleContextMenu(e, msgObj)}
      >
        <div className="message-container">
          <div className="message-header">
            <div className="profile-icon">{msgObj.name.charAt(0).toUpperCase()}</div>
            <div className="sender-name">{msgObj.name}</div>
          </div>
          {renderMessageContent()}
          <div className="message-time">{formatTime(msgObj.date)}</div>
        </div>
      </div>
    );
  };

  if (!user) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="chat-app" onClick={closeContextMenu}>
      <div className="chat-header">
        <h2>Professional Community</h2>
        <div className="header-actions">
          <button className="logout-btn" onClick={handleLogout}>Logout</button>
        </div>
      </div>

      <div className="messages-container">
        <div className="messages-list">
          {messages.map(renderMessage)}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {contextMenu && (
        <div
          className="context-menu"
          style={{
            top: contextMenu.mouseY,
            left: contextMenu.mouseX,
          }}
        >
          <button onClick={handleCopy} className="context-menu-item">
            Copy
          </button>
          {contextMenu.message.uid === user.uid && contextMenu.message.type === 'text' && (
            <button onClick={handleEdit} className="context-menu-item">
              Edit
            </button>
          )}
          {contextMenu.message.uid === user.uid && (
            <button onClick={handleDeleteMsg} className="context-menu-item delete">
              Delete
            </button>
          )}
          <button onClick={closeContextMenu} className="context-menu-item">
            Cancel
          </button>
        </div>
      )}

      {attachmentPreview && (
        <div className="attachment-preview">
          <div className="preview-content">
            {attachmentPreview.type === 'image' ? (
              <img src={attachmentPreview.url} alt={attachmentPreview.name} className="preview-image" />
            ) : (
              <div className="preview-file">
                {getFileIcon(attachmentPreview.type)}
                <span>{attachmentPreview.name}</span>
                <span className="file-size">({formatFileSize(attachmentPreview.size)})</span>
              </div>
            )}
          </div>
          <button onClick={removeAttachment} className="remove-attachment">×</button>
        </div>
      )}

      {audioBlob && (
        <div className="audio-preview">
          <div className="audio-preview-content">
            <Mic className="w-5 h-5" />
            <span>Voice message recorded</span>
          </div>
          <button onClick={() => setAudioBlob(null)} className="remove-audio">×</button>
        </div>
      )}

      <div className="input-container">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          style={{ display: 'none' }}
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt"
        />
        
        <button 
          className="attachment-button"
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip className="w-5 h-5" />
        </button>

        <div className="input-wrapper">
          <textarea
            ref={textareaRef}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={update ? "Edit message..." : "Type a message..."}
            className="message-input"
            rows="1"
          />
        </div>

        {msg.trim() || attachmentPreview ? (
          <button className="send-button" onClick={handleSend}>
            <Send className="w-5 h-5" />
          </button>
        ) : (
          <button 
            className={`mic-button ${isRecording ? 'recording' : ''}`}
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onMouseLeave={stopRecording}
          >
            <Mic className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

export default GroupChat;