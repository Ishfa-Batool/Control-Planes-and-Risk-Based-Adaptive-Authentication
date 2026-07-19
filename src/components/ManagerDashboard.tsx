/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Users, 
  ClipboardList, 
  ShieldAlert, 
  Search, 
  Calendar, 
  UserPlus, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  UserCheck, 
  Send,
  RefreshCw,
  Trash2
} from 'lucide-react';
import { dbService, logAuditEvent } from '../services/db';
import { User, Task, AuditLog, TaskStatus, AuditEventType } from '../types';

interface ManagerDashboardProps {
  currentManager: User;
}

type TabType = 'TASKS' | 'EMPLOYEES' | 'AUDIT';

export default function ManagerDashboard({ currentManager }: ManagerDashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('TASKS');
  const [employees, setEmployees] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);

  // Filtering states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [logFilter, setLogFilter] = useState<string>('ALL');

  // Loading states
  const [isLoading, setIsLoading] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // --- FORM STATES ---
  // Create Task Form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskDeadline, setTaskDeadline] = useState('');
  const [taskAssigned, setTaskAssigned] = useState<string[]>([]); // Array of employee IDs

  // Create Employee Form
  const [empName, setEmpName] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empPass, setEmpPass] = useState('password123'); // Default university password

  // Task detail expandable state
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');

  // Fetch all database status
  const loadDashboardData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    setErrorMsg('');
    try {
      const [empList, taskList, logList] = await Promise.all([
        dbService.users.getEmployees(),
        dbService.tasks.getTasks(),
        dbService.auditLogs.getLogs(),
      ]);
      setEmployees(empList);
      setTasks(taskList);
      setLogs(logList);
    } catch (err: any) {
      setErrorMsg('Failed to load database. Please try reloading.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  // Handle Employee Creation
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empEmail.trim() || !empPass.trim()) {
      setErrorMsg('All fields are required to register an employee.');
      return;
    }

    setIsActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await dbService.users.createEmployee(
        currentManager.id,
        currentManager.email,
        empEmail,
        empName,
        empPass
      );
      setSuccessMsg(`Employee profile "${empName}" registered successfully! Seed password is "${empPass}".`);
      
      // Reset Form fields
      setEmpName('');
      setEmpEmail('');
      setEmpPass('password123');

      // Reload dashboard collections
      await loadDashboardData(true);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error creating employee profile.');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Handle Task Assignment & Creation
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDesc.trim() || !taskDeadline) {
      setErrorMsg('Title, description, and deadline date are required.');
      return;
    }

    if (taskAssigned.length === 0) {
      setErrorMsg('Please select at least one employee to assign to this project/task.');
      return;
    }

    setIsActionLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      await dbService.tasks.createTask(
        currentManager.id,
        taskTitle,
        taskDesc,
        taskDeadline,
        taskAssigned
      );
      
      setSuccessMsg(`Task "${taskTitle}" assigned successfully!`);
      
      // Reset Form fields
      setTaskTitle('');
      setTaskDesc('');
      setTaskDeadline('');
      setTaskAssigned([]);

      // Reload dashboard collections
      await loadDashboardData(true);
    } catch (err: any) {
      setErrorMsg('Error creating task.');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Toggle assigned employee checkbox selection
  const handleAssignedCheckboxChange = (empId: string) => {
    if (taskAssigned.includes(empId)) {
      setTaskAssigned(taskAssigned.filter(id => id !== empId));
    } else {
      setTaskAssigned([...taskAssigned, empId]);
    }
  };

  // Submit text update / commentary note on a project/task
  const handleAddComment = async (taskId: string) => {
    if (!commentText.trim()) return;
    setIsActionLoading(true);
    try {
      await dbService.tasks.addTaskUpdate(
        taskId,
        commentText,
        currentManager.id,
        currentManager.name
      );
      setCommentText('');
      await loadDashboardData(true);
    } catch (err) {
      setErrorMsg('Failed to post project update.');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Update status directly from manager portal
  const handleUpdateTaskStatus = async (taskId: string, newStatus: TaskStatus) => {
    try {
      await dbService.tasks.updateTaskStatus(
        taskId,
        newStatus,
        currentManager.id,
        currentManager.name
      );
      await loadDashboardData(true);
    } catch (err) {
      setErrorMsg('Failed to update task status.');
    }
  };

  // Purge/clear security audit logs
  const handleClearLogs = async () => {
    if (window.confirm('WARNING: Are you sure you want to permanently clear all security audit logs? This action is logged for compliance.')) {
      try {
        await dbService.auditLogs.clearLogs();
        await logAuditEvent(
          currentManager.id,
          currentManager.email,
          'LOGOUT',
          'SUCCESS',
          'Security database logs purged by manager.'
        );
        await loadDashboardData(true);
      } catch (err) {
        setErrorMsg('Failed to clear logs.');
      }
    }
  };

  // Get matching user names from list for initials bubbles
  const getEmployeeNames = (ids: string[]) => {
    return ids.map(id => {
      const emp = employees.find(e => e.id === id);
      return emp ? emp.name : 'Unknown';
    });
  };

  // Filter tasks based on query and filters
  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          task.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || task.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  // Filter audit logs
  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.email.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          log.details.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          log.eventType.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesEvent = logFilter === 'ALL' || log.eventType === logFilter;
    return matchesSearch && matchesEvent;
  });

  return (
    <div className="space-y-6" id="manager-dashboard-view">
      {/* Dynamic Status messages */}
      {(errorMsg || successMsg) && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          {errorMsg && (
            <div className="p-4 bg-red-50/50 border border-red-200 rounded-xl flex items-start space-x-3 text-red-700 animate-fadeIn">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span className="text-xs font-semibold">{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl flex items-start space-x-3 text-emerald-800 animate-fadeIn">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              <span className="text-xs font-semibold">{successMsg}</span>
            </div>
          )}
        </div>
      )}

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 bg-white shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8 h-14 items-center">
            <button
              id="tab-tasks"
              onClick={() => { setActiveTab('TASKS'); setSearchQuery(''); }}
              className={`flex items-center space-x-2 text-xs font-bold uppercase tracking-wider h-14 border-b-2 transition-all ${
                activeTab === 'TASKS' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>Projects</span>
              <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded font-bold font-mono">
                {tasks.length}
              </span>
            </button>

            <button
              id="tab-employees"
              onClick={() => { setActiveTab('EMPLOYEES'); setSearchQuery(''); }}
              className={`flex items-center space-x-2 text-xs font-bold uppercase tracking-wider h-14 border-b-2 transition-all ${
                activeTab === 'EMPLOYEES' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Personnel</span>
              <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded font-bold font-mono">
                {employees.length}
              </span>
            </button>

            <button
              id="tab-audit"
              onClick={() => { setActiveTab('AUDIT'); setSearchQuery(''); }}
              className={`flex items-center space-x-2 text-xs font-bold uppercase tracking-wider h-14 border-b-2 transition-all ${
                activeTab === 'AUDIT' 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <ShieldAlert className="h-4 w-4" />
              <span>Security Logs</span>
              <span className="bg-red-50 text-red-700 text-[10px] px-2 py-0.5 rounded font-bold font-mono border border-red-100">
                {logs.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Dashboard Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-indigo-600 border-t-transparent"></div>
            <p className="text-xs font-medium text-slate-500 font-mono">Querying database collections...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* --- WORKSPACE LEFT PANEL (FORMS / TOOL PANEL) --- */}
            <div className="lg:col-span-1 space-y-6">
              
              {/* Contextual form panel depending on current tab */}
              {activeTab === 'TASKS' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-5" id="panel-assign-task">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                      <Plus className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm font-display">Assign New Project</h3>
                  </div>

                  <form onSubmit={handleCreateTask} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Project / Task Title
                      </label>
                      <input
                        id="input-task-title"
                        type="text"
                        required
                        placeholder="e.g. Database Redesign"
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-medium text-slate-800 placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Task Description
                      </label>
                      <textarea
                        id="input-task-desc"
                        required
                        rows={3}
                        placeholder="Provide details about expectations, files to use, or access limits..."
                        value={taskDesc}
                        onChange={(e) => setTaskDesc(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-medium text-slate-800 placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Deadline Target
                      </label>
                      <div className="relative">
                        <input
                          id="input-task-deadline"
                          type="date"
                          required
                          value={taskDeadline}
                          onChange={(e) => setTaskDeadline(e.target.value)}
                          className="w-full pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-semibold text-slate-800 font-mono"
                        />
                        <Calendar className="absolute right-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Assign to Employees (Select multiple)
                      </label>
                      {employees.length === 0 ? (
                        <p className="text-xs text-amber-600 font-semibold font-mono">No employees registered. Create personnel profiles first!</p>
                      ) : (
                        <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200 max-h-40 overflow-y-auto space-y-2">
                          {employees.map((emp) => (
                            <label key={emp.id} className="flex items-center space-x-3 cursor-pointer p-1 rounded hover:bg-slate-150 transition-colors">
                              <input
                                type="checkbox"
                                checked={taskAssigned.includes(emp.id)}
                                onChange={() => handleAssignedCheckboxChange(emp.id)}
                                className="h-4 w-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                              />
                              <div className="text-xs">
                                <span className="font-bold text-slate-700 block">{emp.name}</span>
                                <span className="text-[9px] text-slate-400 block font-mono">{emp.email}</span>
                              </div>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      id="btn-create-task"
                      type="submit"
                      disabled={isActionLoading || employees.length === 0}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center space-x-2 shadow-xs disabled:opacity-50"
                    >
                      <span>Assign Project</span>
                    </button>
                  </form>
                </div>
              )}

              {activeTab === 'EMPLOYEES' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-5" id="panel-register-employee">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                      <UserPlus className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm font-display">Register Employee</h3>
                  </div>

                  <form onSubmit={handleCreateEmployee} className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Full Name
                      </label>
                      <input
                        id="input-emp-name"
                        type="text"
                        required
                        placeholder="e.g. Alex Rivera"
                        value={empName}
                        onChange={(e) => setEmpName(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-medium text-slate-800 placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        University Email Address
                      </label>
                      <input
                        id="input-emp-email"
                        type="email"
                        required
                        placeholder="name@uni.edu"
                        value={empEmail}
                        onChange={(e) => setEmpEmail(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-medium text-slate-800 placeholder:text-slate-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 font-mono">
                        Temporary Password
                      </label>
                      <input
                        id="input-emp-pass"
                        type="text"
                        required
                        value={empPass}
                        onChange={(e) => setEmpPass(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-mono text-slate-800"
                      />
                      <span className="text-[10px] text-slate-400 mt-1 block leading-relaxed font-sans">
                        Employee must enroll in Google Authenticator 2FA at their first login attempt using this temporary password.
                      </span>
                    </div>

                    <button
                      id="btn-register-employee"
                      type="submit"
                      disabled={isActionLoading}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center space-x-2 shadow-xs disabled:opacity-50"
                    >
                      <span>Create Account</span>
                    </button>
                  </form>
                </div>
              )}

              {activeTab === 'AUDIT' && (
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-5" id="panel-audit-stats">
                  <div className="flex items-center space-x-2.5">
                    <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-700">
                      <ShieldAlert className="h-4.5 w-4.5" />
                    </div>
                    <h3 className="font-bold text-slate-800 text-sm font-display">Log Compliance</h3>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                      <span className="text-[9px] text-slate-400 font-bold font-mono block uppercase">Total Recorded Logs</span>
                      <span className="text-3xl font-bold text-slate-800 mt-1 block font-display">{logs.length}</span>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-4 border border-slate-200 space-y-2">
                      <span className="text-[9px] text-slate-400 font-bold font-mono block uppercase">System Audit Integrity</span>
                      <div className="flex items-center space-x-2 text-emerald-700">
                        <UserCheck className="h-4 w-4" />
                        <span className="text-xs font-bold">Active Monitoring Enabled</span>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-relaxed font-sans">
                        Security details are hard-buffered and timestamped instantly from user input to maintain clear academic audit trails.
                      </p>
                    </div>

                    <button
                      id="btn-clear-logs"
                      onClick={handleClearLogs}
                      className="w-full border border-red-200 hover:bg-red-50 text-red-600 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear Audit Logs</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Utility Info Block */}
              <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-slate-700 space-y-2">
                <span className="text-[9px] text-indigo-700 font-bold uppercase tracking-wider font-mono block">Academic Project Context</span>
                <p className="text-xs leading-relaxed">
                  This multi-role applet enforces key administrative paradigms:
                </p>
                <ul className="text-[11px] space-y-1 text-slate-500 list-disc pl-4 leading-relaxed font-sans">
                  <li>Managers configure workspace settings and enroll researchers.</li>
                  <li>Employees query assigned schedules and report status logs.</li>
                  <li>Compliance flows lock system assets behind real 2FA challenges.</li>
                </ul>
              </div>

            </div>

            {/* --- WORKSPACE RIGHT PANEL (DATA LISTS) --- */}
            <div className="lg:col-span-2 space-y-4">
              
              {/* Filter and Search Bar */}
              <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">
                <div className="relative w-full md:max-w-xs">
                  <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder={
                      activeTab === 'TASKS' ? "Search tasks by description..." :
                      activeTab === 'EMPLOYEES' ? "Search employees..." : "Search logs by email, type..."
                    }
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs font-medium text-slate-800 placeholder:text-slate-400"
                  />
                </div>

                <div className="flex gap-2 w-full md:w-auto shrink-0">
                  {activeTab === 'TASKS' && (
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold text-slate-600"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Stuck">Stuck</option>
                    </select>
                  )}

                  {activeTab === 'AUDIT' && (
                    <select
                      value={logFilter}
                      onChange={(e) => setLogFilter(e.target.value)}
                      className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-xs font-semibold text-slate-600"
                    >
                      <option value="ALL">All Event Types</option>
                      <option value="REGISTER">Register</option>
                      <option value="LOGIN_ATTEMPT">Login Attempt</option>
                      <option value="2FA_SETUP">2FA Setup</option>
                      <option value="2FA_VERIFIED">2FA Verified</option>
                      <option value="2FA_FAILED">2FA Failed</option>
                      <option value="EMPLOYEE_CREATION">Employee Created</option>
                    </select>
                  )}

                  <button
                    onClick={() => loadDashboardData()}
                    className="p-1.5 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 text-slate-400 hover:text-slate-600 transition-colors flex items-center justify-center cursor-pointer"
                    title="Reload Current Board"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* --- VIEW 1: TASKS BOARD --- */}
              {activeTab === 'TASKS' && (
                <div className="space-y-3.5" id="tasks-list">
                  {filteredTasks.length === 0 ? (
                    <div className="bg-white border border-dashed border-slate-200 rounded-xl py-12 text-center text-slate-400">
                      <ClipboardList className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      <p className="text-xs font-semibold">No projects assigned matching filters.</p>
                    </div>
                  ) : (
                    filteredTasks.map((task) => {
                      const isExpanded = expandedTaskId === task.id;
                      const assignedNames = getEmployeeNames(task.assignedTo);
                      
                      return (
                        <div 
                          key={task.id} 
                          className={`bg-white rounded-xl border transition-all overflow-hidden ${
                            isExpanded ? 'border-slate-800 shadow-xs' : 'border-slate-200 hover:border-slate-300 shadow-xs'
                          }`}
                        >
                          {/* Task Card Header */}
                          <div 
                            onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                            className="p-5 cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            <div className="space-y-1">
                              <h4 className="font-bold text-slate-800 text-sm font-display flex items-center gap-2">
                                <span>{task.title}</span>
                              </h4>
                              <div className="flex flex-wrap gap-2 items-center text-[10px] text-slate-500 font-mono">
                                <span className="flex items-center space-x-1">
                                  <Calendar className="h-3 w-3" />
                                  <span>Due: {task.deadline}</span>
                                </span>
                                <span>•</span>
                                <span className="flex items-center space-x-1">
                                  <Users className="h-3 w-3" />
                                  <span>{task.assignedTo.length} assigned</span>
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              {/* Quick status dropdown for manager */}
                              <select
                                value={task.status}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => handleUpdateTaskStatus(task.id, e.target.value as TaskStatus)}
                                className={`text-[9px] font-bold uppercase font-mono px-2.5 py-1 rounded border focus:outline-none cursor-pointer ${
                                  task.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                  task.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                  task.status === 'Stuck' ? 'bg-red-50 text-red-700 border-red-200' :
                                  'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                <option value="Pending">Pending</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Completed">Completed</option>
                                <option value="Stuck">Stuck</option>
                              </select>

                              {/* Collapse/Expand indicator */}
                              <span className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 shrink-0">
                                {isExpanded ? 'Hide updates' : 'View updates'}
                              </span>
                            </div>
                          </div>

                          {/* Task Card Details & Progress Log (Expanded) */}
                          {isExpanded && (
                            <div className="border-t border-slate-200 bg-slate-50 px-5 py-5 space-y-4">
                              <div className="space-y-2">
                                <h5 className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Project Specification</h5>
                                <p className="text-xs text-slate-700 leading-relaxed bg-white p-3.5 rounded-lg border border-slate-200 font-sans">
                                  {task.description}
                                </p>
                              </div>

                              <div className="space-y-2">
                                <h5 className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Assigned Personnel</h5>
                                <div className="flex flex-wrap gap-2">
                                  {assignedNames.map((name, idx) => (
                                    <div key={idx} className="flex items-center space-x-2 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                                      <div className="w-4 h-4 bg-indigo-50 text-indigo-700 text-[9px] font-bold rounded flex items-center justify-center uppercase">
                                        {name.charAt(0)}
                                      </div>
                                      <span className="text-[11px] font-semibold text-slate-700">{name}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* Task Updates Commentary Log */}
                              <div className="space-y-3">
                                <h5 className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono">Project Activity & Audit Logs</h5>
                                
                                {/* Add new commentary form */}
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder="Post a managerial instruction or commentary note..."
                                    value={commentText}
                                    onChange={(e) => setCommentText(e.target.value)}
                                    className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 text-xs text-slate-850"
                                  />
                                  <button
                                    onClick={() => handleAddComment(task.id)}
                                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-all"
                                  >
                                    <Send className="h-3 w-3" />
                                    <span>Post</span>
                                  </button>
                                </div>

                                <div className="space-y-2 max-h-56 overflow-y-auto">
                                  {task.updates.length === 0 ? (
                                    <p className="text-xs text-slate-400 italic">No activity updates yet.</p>
                                  ) : (
                                    task.updates.map((update) => (
                                      <div key={update.id} className="bg-white p-3 rounded-lg border border-slate-200 space-y-1">
                                        <div className="flex justify-between text-[10px] text-slate-400">
                                          <span className="font-bold text-slate-700">{update.authorName}</span>
                                          <span className="font-mono">{new Date(update.timestamp).toLocaleString()}</span>
                                        </div>
                                        <p className="text-xs text-slate-600 leading-relaxed font-sans">{update.text}</p>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* --- VIEW 2: EMPLOYEE DIRECTORY --- */}
              {activeTab === 'EMPLOYEES' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden" id="employees-list">
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm font-display">Registered Workspace Personnel</h4>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {employees.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-semibold">No personnel accounts registered.</p>
                      </div>
                    ) : (
                      employees.map((emp) => (
                        <div key={emp.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-700 font-bold font-sans uppercase text-xs">
                              {emp.name.charAt(0)}
                            </div>
                            <div>
                              <h5 className="font-bold text-slate-800 text-xs">{emp.name}</h5>
                              <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{emp.email}</span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-4">
                            <div className="text-left sm:text-right">
                              <span className="text-[9px] text-slate-400 uppercase tracking-wider block font-bold font-mono">Registered Date</span>
                              <span className="text-xs font-semibold text-slate-700 block font-mono">{new Date(emp.createdAt).toLocaleDateString()}</span>
                            </div>

                            <div className="shrink-0">
                              {emp.is2FAEnabled ? (
                                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9px] font-bold font-mono border border-emerald-200">
                                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
                                  <span>2FA ACTIVE</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[9px] font-bold font-mono border border-amber-200">
                                  <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping"></span>
                                  <span>SETUP PENDING</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* --- VIEW 3: COMPREHENSIVE AUDIT LOGS --- */}
              {activeTab === 'AUDIT' && (
                <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden" id="audit-logs-list">
                  <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
                    <h4 className="font-bold text-slate-800 text-sm font-display">Security & Audit Records</h4>
                    <span className="bg-white text-slate-500 text-[9px] font-mono px-2 py-0.5 rounded border border-slate-200 font-bold uppercase tracking-wider">
                      Immutable Buffer
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                    {filteredLogs.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <ShieldAlert className="h-8 w-8 mx-auto mb-2 opacity-40" />
                        <p className="text-xs font-semibold">No audit logs matching query.</p>
                      </div>
                    ) : (
                      filteredLogs.map((log) => (
                        <div key={log.id} className="p-4 hover:bg-slate-50/50 transition-colors flex flex-col md:flex-row md:items-start justify-between gap-3 text-xs">
                          
                          <div className="space-y-1.5 md:max-w-xl">
                            <div className="flex items-center space-x-2 flex-wrap gap-1">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold font-mono uppercase tracking-wider ${
                                log.eventType === '2FA_VERIFIED' || log.eventType === '2FA_SETUP' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                                log.eventType === '2FA_FAILED' || log.eventType === 'LOGIN_ATTEMPT' && log.status === 'FAILURE' ? 'bg-red-50 text-red-800 border border-red-200' :
                                log.eventType === 'EMPLOYEE_CREATION' ? 'bg-purple-50 text-purple-800 border border-purple-200' :
                                'bg-slate-100 text-slate-700'
                              }`}>
                                {log.eventType.replace('_', ' ')}
                              </span>

                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold font-mono border ${
                                log.status === 'SUCCESS' ? 'bg-emerald-50/50 text-emerald-700 border-emerald-200' : 'bg-red-50/50 text-red-700 border-red-200'
                              }`}>
                                {log.status}
                              </span>

                              <span className="text-slate-400 font-mono text-[9px]">({log.ipAddress})</span>
                            </div>

                            <p className="font-bold text-slate-700 font-mono text-xs">{log.email}</p>
                            <p className="text-slate-500 leading-relaxed text-[11px] font-sans">{log.details}</p>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[10px] text-slate-400 block font-mono">
                              {new Date(log.timestamp).toLocaleString()}
                            </span>
                          </div>

                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

            </div>

          </div>
        )}
      </div>
    </div>
  );
}
