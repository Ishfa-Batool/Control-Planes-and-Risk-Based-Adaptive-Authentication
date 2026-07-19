/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ClipboardList, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Send, 
  MessageSquare, 
  RefreshCw,
  Search,
  ChevronRight
} from 'lucide-react';
import { dbService } from '../services/db';
import { User, Task, TaskStatus } from '../types';

interface EmployeeDashboardProps {
  currentEmployee: User;
}

export default function EmployeeDashboard({ currentEmployee }: EmployeeDashboardProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  
  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Loading States
  const [isLoading, setIsLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Load employee-specific tasks
  const loadEmployeeTasks = async (silent = false) => {
    if (!silent) setIsLoading(true);
    setErrorMessage('');
    try {
      const allTasks = await dbService.tasks.getTasks();
      // Filter only tasks where this employee is in the assignedTo array
      const myTasks = allTasks.filter(t => t.assignedTo.includes(currentEmployee.id));
      setTasks(myTasks);

      // Default select the first task if none is selected and tasks exist
      if (!selectedTaskId && myTasks.length > 0) {
        setSelectedTaskId(myTasks[0].id);
      }
    } catch (err) {
      setErrorMessage('Failed to reload assignments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadEmployeeTasks();
  }, []);

  const selectedTask = tasks.find(t => t.id === selectedTaskId);

  // Update Status action
  const handleUpdateStatus = async (newStatus: TaskStatus) => {
    if (!selectedTaskId) return;
    setIsActionLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await dbService.tasks.updateTaskStatus(
        selectedTaskId,
        newStatus,
        currentEmployee.id,
        currentEmployee.name
      );
      setSuccessMessage(`Status updated to "${newStatus}"!`);
      await loadEmployeeTasks(true);
    } catch (err) {
      setErrorMessage('Failed to update task status.');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Add text commentary note
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTaskId || !commentText.trim()) return;
    
    setIsActionLoading(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await dbService.tasks.addTaskUpdate(
        selectedTaskId,
        commentText,
        currentEmployee.id,
        currentEmployee.name
      );
      setCommentText('');
      setSuccessMessage('Progress commentary posted successfully!');
      await loadEmployeeTasks(true);
    } catch (err) {
      setErrorMessage('Failed to post comment.');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Filter tasks based on search & status selection
  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8" id="employee-dashboard-view">
      
      {/* Banner Messages */}
      {(errorMessage || successMessage) && (
        <div className="mb-6">
          {errorMessage && (
            <div className="p-4 bg-red-50/50 border border-red-200 rounded-xl flex items-start space-x-3 text-red-700 animate-fadeIn">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span className="text-xs font-semibold">{errorMessage}</span>
            </div>
          )}
          {successMessage && (
            <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl flex items-start space-x-3 text-emerald-800 animate-fadeIn">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="text-xs font-semibold">{successMessage}</span>
            </div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-24 space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-600 border-t-transparent"></div>
          <p className="text-xs font-medium text-slate-500 font-mono">Querying your task assignments...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* --- LEFT PANEL: MY ASSIGNMENTS LIST (5 Columns) --- */}
          <div className="lg:col-span-5 space-y-4">
            
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <ClipboardList className="h-4.5 w-4.5 text-indigo-600" />
                  <h3 className="font-bold text-slate-800 text-sm font-display">My Project Assignments</h3>
                </div>
                <button
                  onClick={() => loadEmployeeTasks()}
                  className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 border border-slate-200 transition-colors"
                  title="Reload assignments list"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Filtering Controls */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search keywords..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs text-slate-800 font-medium"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-xs text-slate-600 font-semibold"
                >
                  <option value="ALL">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Stuck">Stuck</option>
                </select>
              </div>
            </div>

            {/* List container */}
            <div className="space-y-3.5" id="employee-tasks-list">
              {filteredTasks.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-200 rounded-xl py-12 text-center text-slate-400">
                  <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-40" />
                  <p className="text-xs font-semibold">No active projects matching criteria.</p>
                </div>
              ) : (
                filteredTasks.map((task) => {
                  const isSelected = task.id === selectedTaskId;
                  return (
                    <div
                      key={task.id}
                      onClick={() => { setSelectedTaskId(task.id); setErrorMessage(''); setSuccessMessage(''); }}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                        isSelected 
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs scale-[1.01]' 
                          : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 shadow-xs'
                      }`}
                    >
                      <div className="space-y-1 flex-1 min-w-0">
                        <h4 className="font-bold text-xs font-display truncate">{task.title}</h4>
                        <div className="flex items-center space-x-2 text-[10px]">
                          <span className={`inline-flex items-center space-x-1 font-mono ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                            <Calendar className="h-3 w-3" />
                            <span>Due: {task.deadline}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <span className={`text-[9px] px-2 py-0.5 rounded font-bold font-mono uppercase ${
                          task.status === 'Completed' ? (isSelected ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-700 border border-emerald-150') :
                          task.status === 'In Progress' ? (isSelected ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-700 border border-blue-150') :
                          task.status === 'Stuck' ? (isSelected ? 'bg-white/20 text-white' : 'bg-red-50 text-red-700 border border-red-150') :
                          (isSelected ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-700 border border-amber-150')
                        }`}>
                          {task.status}
                        </span>
                        <ChevronRight className={`h-4 w-4 ${isSelected ? 'text-slate-300' : 'text-slate-400'}`} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>

          {/* --- RIGHT PANEL: DETAILED WORKSPACE (7 Columns) --- */}
          <div className="lg:col-span-7">
            {selectedTask ? (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden" id="task-workspace-panel">
                
                {/* Header detail */}
                <div className="p-6 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-indigo-600 block">Active Workspace</span>
                    <h2 className="text-lg font-bold text-slate-800 mt-1 font-display">{selectedTask.title}</h2>
                  </div>

                  <div className="flex items-center space-x-4">
                    <div className="text-left sm:text-right">
                      <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold font-mono">Target Deadline</span>
                      <span className="text-xs font-bold text-slate-700 block font-mono">{selectedTask.deadline}</span>
                    </div>

                    {/* Change Status select box */}
                    <div>
                      <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold font-mono">Update Status</span>
                      <select
                        value={selectedTask.status}
                        onChange={(e) => handleUpdateStatus(e.target.value as TaskStatus)}
                        disabled={isActionLoading}
                        className="text-xs font-bold bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 focus:outline-none cursor-pointer mt-1 text-slate-700"
                      >
                        <option value="Pending">Pending</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Stuck">Stuck</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  {/* Task description block */}
                  <div className="space-y-2">
                    <h5 className="text-[9px] text-slate-400 uppercase tracking-wider font-bold font-mono">Project Requirements</h5>
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 text-xs text-slate-700 leading-relaxed font-sans">
                      {selectedTask.description}
                    </div>
                  </div>

                  {/* Add interactive notes form */}
                  <form onSubmit={handleAddComment} className="space-y-3">
                    <h5 className="text-[9px] text-slate-400 uppercase tracking-wider font-bold flex items-center space-x-1 font-mono">
                      <MessageSquare className="h-3 w-3" />
                      <span>Post Progress Update Report</span>
                    </h5>
                    
                    <div className="flex gap-2">
                      <input
                        id="input-comment-text"
                        type="text"
                        required
                        placeholder="Detail completed milestones, blockers encountered, or notes..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs text-slate-800 placeholder:text-slate-400 font-medium"
                      />
                      <button
                        id="btn-post-comment"
                        type="submit"
                        disabled={isActionLoading || !commentText.trim()}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-all shadow-xs"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Post Note</span>
                      </button>
                    </div>
                  </form>

                  {/* Progress history audit logs inside the task */}
                  <div className="space-y-3">
                    <h5 className="text-[9px] text-slate-400 uppercase tracking-wider font-bold font-mono">Project Activity History</h5>
                    <div className="space-y-3 max-h-[220px] overflow-y-auto divide-y divide-slate-100 pr-1">
                      {selectedTask.updates.length === 0 ? (
                        <p className="text-xs text-slate-400 italic text-center py-4">No logged activity yet. Change status or post a note above.</p>
                      ) : (
                        selectedTask.updates.map((update) => (
                          <div key={update.id} className="pt-3 first:pt-0 space-y-1">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="font-bold text-indigo-700">{update.authorName}</span>
                              <span className="text-slate-400 font-mono">{new Date(update.timestamp).toLocaleString()}</span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed font-sans">{update.text}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                </div>

              </div>
            ) : (
              <div className="bg-white border border-dashed border-slate-200 rounded-xl py-24 text-center text-slate-400 flex flex-col items-center justify-center">
                <ClipboardList className="h-10 w-10 opacity-40 mb-3" />
                <h4 className="font-bold text-slate-700 text-sm font-display">Select an Assignment</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Click on any project card in the left column to inspect specifications, change task progress, and submit compliance commentaries.
                </p>
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
