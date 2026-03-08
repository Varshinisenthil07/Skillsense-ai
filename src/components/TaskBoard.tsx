import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, MoreVertical, Clock, CheckCircle2, Circle, AlertCircle, Trash2, GripVertical } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { Task } from '../types';

export const TaskBoard = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newTask, setNewTask] = useState<{
    title: string;
    description: string;
    priority: Task['priority'];
  }>({ title: '', description: '', priority: 'medium' });

  useEffect(() => {
    if (!user) return;

    const q = query(collection(db, 'tasks'), where('userId', '==', user.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const taskList = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Task[];
      setTasks(taskList);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tasks');
    });

    return () => unsubscribe();
  }, [user]);

  const addTask = async () => {
    if (!user || !newTask.title.trim()) return;
    try {
      await addDoc(collection(db, 'tasks'), {
        userId: user.id,
        title: newTask.title,
        description: newTask.description,
        status: 'todo',
        priority: newTask.priority,
        createdAt: serverTimestamp()
      });
      setNewTask({ title: '', description: '', priority: 'medium' });
      setIsAdding(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tasks');
    }
  };

  const updateTaskStatus = async (taskId: string, newStatus: Task['status']) => {
    try {
      await updateDoc(doc(db, 'tasks', taskId), { status: newStatus });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tasks');
    }
  };

  const deleteTask = async (taskId: string) => {
    try {
      await deleteDoc(doc(db, 'tasks', taskId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'tasks');
    }
  };

  const columns: { id: Task['status']; title: string; icon: any }[] = [
    { id: 'todo', title: 'To Do', icon: Circle },
    { id: 'in-progress', title: 'In Progress', icon: Clock },
    { id: 'done', title: 'Completed', icon: CheckCircle2 },
  ];

  const getPriorityColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-100';
      case 'medium': return 'text-orange-600 bg-orange-50 border-orange-100';
      case 'low': return 'text-emerald-600 bg-emerald-50 border-emerald-100';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 p-6">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Study Task Board</h1>
          <p className="text-slate-500">Manage your learning objectives and track progress.</p>
        </div>
        <button
          onClick={() => setIsAdding(true)}
          className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-100"
        >
          <Plus className="w-5 h-5" />
          New Task
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {columns.map(column => (
          <div key={column.id} className="space-y-6">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <column.icon className={`w-5 h-5 ${column.id === 'done' ? 'text-emerald-500' : column.id === 'in-progress' ? 'text-orange-500' : 'text-slate-400'}`} />
                <h3 className="font-bold text-slate-700">{column.title}</h3>
                <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-[10px] font-bold rounded-full">
                  {tasks.filter(t => t.status === column.id).length}
                </span>
              </div>
            </div>

            <div className="space-y-4 min-h-[500px] p-2 bg-slate-50/50 rounded-3xl border border-dashed border-slate-200">
              <AnimatePresence mode="popLayout">
                {tasks.filter(t => t.status === column.id).map(task => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 group hover:border-indigo-200 transition-all cursor-default"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button 
                          onClick={() => deleteTask(task.id)}
                          className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h4 className="font-bold text-slate-800 mb-1">{task.title}</h4>
                    <p className="text-xs text-slate-500 line-clamp-2 mb-4">{task.description}</p>
                    
                    <div className="flex items-center gap-2 pt-4 border-t border-slate-50">
                      {column.id !== 'todo' && (
                        <button
                          onClick={() => updateTaskStatus(task.id, column.id === 'done' ? 'in-progress' : 'todo')}
                          className="text-[10px] font-bold text-slate-400 hover:text-indigo-600 uppercase tracking-widest"
                        >
                          Move Back
                        </button>
                      )}
                      {column.id !== 'done' && (
                        <button
                          onClick={() => updateTaskStatus(task.id, column.id === 'todo' ? 'in-progress' : 'done')}
                          className="ml-auto text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-widest"
                        >
                          {column.id === 'todo' ? 'Start' : 'Complete'}
                        </button>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ))}
      </div>

      {/* Add Task Modal */}
      <AnimatePresence>
        {isAdding && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/40 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-center">
                  <h2 className="text-2xl font-bold">Create New Task</h2>
                  <button onClick={() => setIsAdding(false)} className="text-slate-400 hover:text-slate-600">
                    <Plus className="w-6 h-6 rotate-45" />
                  </button>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Task Title</label>
                    <input
                      type="text"
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      placeholder="e.g., Review Thermodynamics Chapter 4"
                      className="w-full px-4 py-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Description</label>
                    <textarea
                      value={newTask.description}
                      onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                      placeholder="What needs to be done?"
                      className="w-full h-32 px-4 py-3 bg-slate-50 rounded-xl border-none focus:ring-2 focus:ring-indigo-500 font-medium resize-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Priority</label>
                    <div className="flex gap-2">
                      {(['low', 'medium', 'high'] as const).map(p => (
                        <button
                          key={p}
                          onClick={() => setNewTask({ ...newTask, priority: p })}
                          className={`flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-widest border-2 transition-all ${
                            newTask.priority === p 
                              ? 'bg-indigo-600 text-white border-indigo-600' 
                              : 'bg-white text-slate-400 border-slate-100 hover:border-slate-200'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={addTask}
                  className="w-full py-4 bg-indigo-600 text-white font-bold rounded-2xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                >
                  Create Task
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
