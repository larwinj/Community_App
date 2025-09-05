import './App.css';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import GroupChat from './components/GroupChat';
import Login from './components/Login';
import Register from './components/Register';

function App() {
  return (
    <div className="App">
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={<GroupChat />} />
        </Routes>
      </Router>
    </div>
  );
}

export default App;