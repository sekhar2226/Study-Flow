const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve frontend files from public folder

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/studyflow';

mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log(' MongoDB Connected Successfully'))
.catch(err => console.error(' MongoDB Connection Error:', err));

// Task Schema
const taskSchema = new mongoose.Schema({
    subject: {
        type: String,
        required: [true, 'Subject is required'],
        trim: true
    },
    topic: {
        type: String,
        required: [true, 'Topic is required'],
        trim: true
    },
    duration: {
        type: Number,
        required: [true, 'Duration is required'],
        min: [0.5, 'Duration must be at least 0.5 hours']
    },
    priority: {
        type: String,
        enum: ['high', 'medium', 'low'],
        default: 'medium'
    },
    deadline: {
        type: Date,
        required: [true, 'Deadline is required']
    },
    completed: {
        type: Boolean,
        default: false
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Task = mongoose.model('Task', taskSchema);

// ================== API ROUTES ==================

// Health Check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'StudyFlow API is running',
        timestamp: new Date().toISOString()
    });
});

// GET all tasks
app.get('/api/tasks', async (req, res) => {
    try {
        const tasks = await Task.find().sort({ createdAt: -1 });
        res.json(tasks);
    } catch (error) {
        res.status(500).json({ 
            message: 'Error fetching tasks', 
            error: error.message 
        });
    }
});

// GET single task by ID
app.get('/api/tasks/:id', async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task) {
            return res.status(404).json({ message: 'Task not found' });
        }
        res.json(task);
    } catch (error) {
        res.status(500).json({ 
            message: 'Error fetching task', 
            error: error.message 
        });
    }
});

// CREATE new task
app.post('/api/tasks', async (req, res) => {
    try {
        const { subject, topic, duration, priority, deadline } = req.body;
        
        // Validation
        if (!subject || !topic || !duration || !deadline) {
            return res.status(400).json({ 
                message: 'Missing required fields' 
            });
        }

        const newTask = new Task({
            subject,
            topic,
            duration,
            priority: priority || 'medium',
            deadline
        });

        const savedTask = await newTask.save();
        res.status(201).json(savedTask);
    } catch (error) {
        res.status(400).json({ 
            message: 'Error creating task', 
            error: error.message 
        });
    }
});

// UPDATE task
app.put('/api/tasks/:id', async (req, res) => {
    try {
        const updatedTask = await Task.findByIdAndUpdate(
            req.params.id,
            req.body,
            { 
                new: true, 
                runValidators: true 
            }
        );
        
        if (!updatedTask) {
            return res.status(404).json({ message: 'Task not found' });
        }
        
        res.json(updatedTask);
    } catch (error) {
        res.status(400).json({ 
            message: 'Error updating task', 
            error: error.message 
        });
    }
});

// TOGGLE Complete status
app.patch('/api/tasks/:id/complete', async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        
        if (!task) {
            return res.status(404).json({ message: 'Task not found' });
        }
        
        task.completed = !task.completed;
        const updatedTask = await task.save();
        
        res.json(updatedTask);
    } catch (error) {
        res.status(400).json({ 
            message: 'Error completing task', 
            error: error.message 
        });
    }
});

// DELETE task
app.delete('/api/tasks/:id', async (req, res) => {
    try {
        const deletedTask = await Task.findByIdAndDelete(req.params.id);
        
        if (!deletedTask) {
            return res.status(404).json({ message: 'Task not found' });
        }
        
        res.json({ 
            message: 'Task deleted successfully', 
            task: deletedTask 
        });
    } catch (error) {
        res.status(500).json({ 
            message: 'Error deleting task', 
            error: error.message 
        });
    }
});

// GET statistics
app.get('/api/stats', async (req, res) => {
    try {
        const totalTasks = await Task.countDocuments();
        const completedTasks = await Task.countDocuments({ completed: true });
        const tasks = await Task.find();
        const totalHours = tasks.reduce((sum, task) => sum + task.duration, 0);

        res.json({
            totalTasks,
            completedTasks,
            pendingTasks: totalTasks - completedTasks,
            totalHours: totalHours.toFixed(1),
            completionRate: totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0
        });
    } catch (error) {
        res.status(500).json({ 
            message: 'Error fetching stats', 
            error: error.message 
        });
    }
});

// DELETE all completed tasks
app.delete('/api/tasks/completed/all', async (req, res) => {
    try {
        const result = await Task.deleteMany({ completed: true });
        res.json({ 
            message: 'All completed tasks deleted', 
            deletedCount: result.deletedCount 
        });
    } catch (error) {
        res.status(500).json({ 
            message: 'Error deleting completed tasks', 
            error: error.message 
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ 
        message: 'Something went wrong!', 
        error: err.message 
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ 
        message: 'Route not found' 
    });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`✅ Server running on port ${PORT}`);
    console.log(`📡 API: http://localhost:${PORT}/api`);
    console.log(`💻 Frontend: http://localhost:${PORT}`);
});