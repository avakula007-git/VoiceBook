
import { useState, useEffect } from 'react';
import './App.css';

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

function getToday() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function App() {
  const [appointments, setAppointments] = useState([]);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState('');

  const [showVoiceConfirmation, setShowVoiceConfirmation] =
    useState(false);

  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(getToday());

 const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  // Load appointments from MongoDB
  useEffect(() => {
    async function fetchAppointments() {
      try {
        const response = await fetch(`${API_URL}/appointments`);

        if (!response.ok) {
          throw new Error('Failed to load appointments');
        }

        const data = await response.json();
        setAppointments(data);
      } catch (error) {
        console.log(error);
      }
    }

    fetchAppointments();
  }, []);

  // Book an appointment
  async function bookAppointment(e) {
    if (e) e.preventDefault();

    if (!name.trim() || !date || !time || !category) {
      alert('Please fill in all appointment details.');
      return;
    }

    const newAppointment = {
      name: name.trim(),
      date,
      time,
      category
    };

    try {
      const response = await fetch(`${API_URL}/appointments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newAppointment)
      });

      if (!response.ok) {
        throw new Error('Booking failed');
      }

      const savedAppointment = await response.json();

      setAppointments((prev) => [...prev, savedAppointment]);

      setName('');
      setDate('');
      setTime('');
      setCategory('');
      setShowVoiceConfirmation(false);

      alert('Appointment Booked Successfully!');
    } catch (error) {
      console.log(error);
      alert('Booking Failed!');
    }
  }

  // Voice Assistant
  function startVoiceAssistant() {
    if (!SpeechRecognition) {
      alert('Voice recognition is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      const lowerText = transcript.toLowerCase();

      console.log('Recognized text:', transcript);

      // Recognize name
      const nameMatch = transcript.match(
        /\bfor\s+(.+?)(?=\s+on\b|\s+at\b|\s+\d{1,2}\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|$)/i
      );

      setName(nameMatch ? nameMatch[1].trim() : '');

      // Recognize date
      const months = {
        january: '01',
        february: '02',
        march: '03',
        april: '04',
        may: '05',
        june: '06',
        july: '07',
        august: '08',
        september: '09',
        october: '10',
        november: '11',
        december: '12'
      };

      let formattedDate = '';

      // Format: 2026-11-13 or 2026/11/13
      const numericDate = transcript.match(
        /\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/
      );

      // Format: 13 November 2026
      const textDate = transcript.match(
        /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/i
      );

      // Format: 13/11/2026
      const indianDate = transcript.match(
        /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/
      );

      if (numericDate) {
        formattedDate =
          `${numericDate[1]}-${String(numericDate[2]).padStart(2, '0')}-${String(numericDate[3]).padStart(2, '0')}`;
      } else if (textDate) {
        formattedDate =
          `${textDate[3]}-${months[textDate[2].toLowerCase()]}-${String(textDate[1]).padStart(2, '0')}`;
      } else if (indianDate) {
        formattedDate =
          `${indianDate[3]}-${String(indianDate[2]).padStart(2, '0')}-${String(indianDate[1]).padStart(2, '0')}`;
      }

      // Validate date using local date values
      if (formattedDate) {
        const [year, month, day] = formattedDate.split('-').map(Number);
        const checkDate = new Date(year, month - 1, day);

        if (
          checkDate.getFullYear() === year &&
          checkDate.getMonth() === month - 1 &&
          checkDate.getDate() === day
        ) {
          setDate(formattedDate);
        } else {
          setDate('');
        }
      } else {
        setDate('');
      }

      // Recognize time
      const timeMatch = transcript.match(
        /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)\b/i
      );

      if (timeMatch) {
        const words = {
          one: 1,
          two: 2,
          three: 3,
          four: 4,
          five: 5,
          six: 6,
          seven: 7,
          eight: 8,
          nine: 9,
          ten: 10,
          eleven: 11,
          twelve: 12
        };

        let hours =
          Number(timeMatch[1]) ||
          words[timeMatch[1].toLowerCase()];

        const minutes = timeMatch[2] || '00';
        const period = timeMatch[3]
          .toLowerCase()
          .replace(/\./g, '');

        if (
          hours >= 1 &&
          hours <= 12 &&
          Number(minutes) <= 59
        ) {
          if (period === 'pm' && hours !== 12) {
            hours += 12;
          }

          if (period === 'am' && hours === 12) {
            hours = 0;
          }

          setTime(
            `${String(hours).padStart(2, '0')}:${minutes}`
          );
        } else {
          setTime('');
        }
      } else {
        setTime('');
      }

      // Recognize category
      if (lowerText.includes('doctor')) {
        setCategory('Doctor');
      } else if (lowerText.includes('meeting')) {
        setCategory('Meeting');
      } else if (lowerText.includes('personal')) {
        setCategory('Personal');
      } else if (lowerText.includes('other')) {
        setCategory('Other');
      } else {
        setCategory('');
      }

      // Show editable confirmation
      setShowVoiceConfirmation(true);
    };

    recognition.onerror = () => {
      alert('Voice recognition failed. Please try again.');
    };

    recognition.start();
  }

  // Try voice recognition again
  function retryVoiceAssistant() {
    setShowVoiceConfirmation(false);
    setName('');
    setDate('');
    setTime('');
    setCategory('');

    startVoiceAssistant();
  }

  // Delete an appointment
  async function deleteAppointment(id) {
    try {
      const response = await fetch(
        `${API_URL}/appointments/${id}`,
        {
          method: 'DELETE'
        }
      );

      if (!response.ok) {
        throw new Error('Delete failed');
      }

      setAppointments((prev) =>
        prev.filter((item) => item._id !== id)
      );
    } catch (error) {
      console.log(error);
      alert('Delete Failed!');
    }
  }

  // Edit an appointment
  async function editAppointment(id) {
    const newName = prompt('Enter new name:');
    if (newName === null || !newName.trim()) return;

    const newDate = prompt('Enter new date (YYYY-MM-DD):');
    if (!newDate) return;

    const newTime = prompt('Enter new time (HH:MM):');
    if (!newTime) return;

    const newCategory = prompt(
      'Enter category (Doctor/Meeting/Personal/Other):'
    );

    if (!newCategory) return;

    try {
      const response = await fetch(
        `${API_URL}/appointments/${id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: newName.trim(),
            date: newDate,
            time: newTime,
            category: newCategory
          })
        }
      );

      if (!response.ok) {
        throw new Error('Update failed');
      }

      const updatedAppointment = await response.json();

      setAppointments((prev) =>
        prev.map((item) =>
          item._id === id ? updatedAppointment : item
        )
      );

      alert('Appointment Updated!');
    } catch (error) {
      console.log(error);
      alert('Update Failed!');
    }
  }

  // Calendar calculations
  const firstDay = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth(),
    1
  ).getDay();

  const daysInMonth = new Date(
    currentMonth.getFullYear(),
    currentMonth.getMonth() + 1,
    0
  ).getDate();

  const calendarDays = [
    ...Array(firstDay).fill(null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => i + 1
    )
  ];

  return (
    <div className="app">

      <header>
        <h2>VoiceBook</h2>
        <p>Voice & Calendar Booking Assistant</p>
      </header>

      <nav>
        <a href="#home">Home</a>
        <a href="#booking">Book Appointment</a>
        <a href="#calendar">Calendar</a>
      </nav>

      <main>

        {/* Home */}
        <section id="home">
          <h1>Welcome to VoiceBook</h1>
          <p>
            Manage your appointments easily with voice assistance.
          </p>
        </section>

        {/* Manual Booking */}
        <section id="booking" className="booking">
          <h2>Book an Appointment</h2>

          <form onSubmit={bookAppointment}>

            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={getToday()}
              required
            />

            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              required
            >
              <option value="">Select Category</option>
              <option value="Doctor">Doctor</option>
              <option value="Meeting">Meeting</option>
              <option value="Personal">Personal</option>
              <option value="Other">Other</option>
            </select>

            <button type="submit">Book Now</button>

          </form>
        </section>

        {/* Voice Assistant */}
        <section className="voice">
          <h2>Voice Assistant</h2>
          <p>Book your appointments using your voice.</p>

          <button
            type="button"
            onClick={startVoiceAssistant}
          >
            🎤 Start Voice Assistant
          </button>

          {showVoiceConfirmation && (
            <div className="voice-confirmation">

              <h3>Confirm Your Appointment</h3>

              <p>Check the recognized details before booking.</p>

              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name"
              />

              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                min={getToday()}
              />

              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Select Category</option>
                <option value="Doctor">Doctor</option>
                <option value="Meeting">Meeting</option>
                <option value="Personal">Personal</option>
                <option value="Other">Other</option>
              </select>

              <button
                type="button"
                onClick={bookAppointment}
              >
                Confirm Booking
              </button>

              <button
                type="button"
                onClick={() => setShowVoiceConfirmation(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={retryVoiceAssistant}
              >
                Try Voice Again
              </button>

            </div>
          )}
        </section>

        {/* Calendar */}
        <section id="calendar" className="appointments">

          <h2>My Calendar</h2>
          <p>View and manage your appointments by date.</p>

          <div className="calendar-navigation">

            <button
              type="button"
              onClick={() =>
                setCurrentMonth(
                  new Date(
                    currentMonth.getFullYear(),
                    currentMonth.getMonth() - 1,
                    1
                  )
                )
              }
            >
              Previous
            </button>

            <h3>
              {currentMonth.toLocaleString('default', {
                month: 'long',
                year: 'numeric'
              })}
            </h3>

            <button
              type="button"
              onClick={() =>
                setCurrentMonth(
                  new Date(
                    currentMonth.getFullYear(),
                    currentMonth.getMonth() + 1,
                    1
                  )
                )
              }
            >
              Next
            </button>

          </div>

          <div className="calendar-grid">

            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
              (day) => (
                <div className="calendar-day-name" key={day}>
                  {day}
                </div>
              )
            )}

            {calendarDays.map((day, index) => {

              if (day === null) {
                return (
                  <div
                    className="calendar-empty"
                    key={`empty-${index}`}
                  />
                );
              }

              const dateString =
                `${currentMonth.getFullYear()}-${String(
                  currentMonth.getMonth() + 1
                ).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

              const hasAppointment = appointments.some(
                (item) => item.date === dateString
              );

              const isToday = dateString === getToday();

              return (
                <button
                  type="button"
                  className={`calendar-date ${
                    selectedDate === dateString ? 'selected' : ''
                  } ${isToday ? 'today' : ''}`}
                  key={dateString}
                  onClick={() => setSelectedDate(dateString)}
                >
                  {day}
                  {hasAppointment && <span> •</span>}
                </button>
              );
            })}

          </div>

          {/* All Appointments */}
          <h3>All Appointments</h3>

          {appointments.length === 0 ? (
            <p>No appointments booked yet.</p>
          ) : (
            appointments.map((item) => (
              <div className="appointment" key={item._id}>

                <h3>{item.name}</h3>
                <p>Date: {item.date}</p>
                <p>Time: {item.time}</p>
                <p>Category: {item.category}</p>

                <button
                  type="button"
                  onClick={() => editAppointment(item._id)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => deleteAppointment(item._id)}
                >
                  Delete
                </button>

              </div>
            ))
          )}

          {/* Selected Date Appointments */}
          <div className="selected-date-appointments">

            <h3>Appointments on {selectedDate}</h3>

            {appointments.filter(
              (item) => item.date === selectedDate
            ).length === 0 ? (
              <p>No appointments for this date.</p>
            ) : (
              appointments
                .filter((item) => item.date === selectedDate)
                .map((item) => (
                  <div key={item._id}>
                    <h4>{item.name}</h4>
                    <p>Time: {item.time}</p>
                    <p>Category: {item.category}</p>
                  </div>
                ))
            )}

          </div>

        </section>

      </main>
    </div>
  );
}

export default App;
