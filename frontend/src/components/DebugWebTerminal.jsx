import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import { executeCommand } from '../utils/axios';

const DebugWebTerminal = ({ instance }) => {
  const [output, setOutput] = useState([]);
  const [currentCommand, setCurrentCommand] = useState('');
  const [commandHistory, setCommandHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const [isExecuting, setIsExecuting] = useState(false);
  const [workingDirectory, setWorkingDirectory] = useState('/');
  const [debugInfo, setDebugInfo] = useState({});
  const outputRef = useRef(null);
  const inputRef = useRef(null);
  const [isScrolledToBottom, setIsScrolledToBottom] = useState(true);

  // Scroll handler for output
  const handleScroll = () => {
    if (!outputRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = outputRef.current;
    setIsScrolledToBottom(scrollTop + clientHeight >= scrollHeight - 10);
  };

  useEffect(() => {
    // Auto-scroll to bottom when new output is added, unless user scrolled up
    if (outputRef.current && isScrolledToBottom) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, isScrolledToBottom]);

  const scrollToBottom = () => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
      setIsScrolledToBottom(true);
    }
  };

  useEffect(() => {
    // Focus input when component mounts
    if (inputRef.current) {
      inputRef.current.focus();
    }
    
    // Add welcome message
    addOutput('=== DEBUG WEB TERMINAL ===', 'info');
    addOutput(`Connected to container: ${instance?.name} (ID: ${instance?.id})`, 'info');
    addOutput(`Container status: ${instance?.status}`, 'info');
    addOutput('This terminal uses the executeCommand API instead of WebSocket', 'info');
    addOutput('Type commands below. Use "clear" to clear the terminal.', 'info');
    addOutput('Available test commands: ls, pwd, whoami, echo "hello"', 'info');
    addOutput('', 'output');
    
    setDebugInfo({
      instanceId: instance?.id,
      instanceName: instance?.name,
      instanceStatus: instance?.status,
      apiEndpoint: `/api/instances/${instance?.id}/execute_command/`
    });
  }, [instance]);

  const addOutput = (text, type = 'output') => {
    const timestamp = new Date().toLocaleTimeString();
    setOutput(prev => [...prev, { 
      text, 
      type, 
      timestamp: Date.now(),
      formattedTime: timestamp,
      id: Math.random().toString(36).substr(2, 9)
    }]);
  };

  const executeCommandInContainer = async (command) => {
    if (!command.trim()) return;

    setIsExecuting(true);
    const startTime = Date.now();
    
    // Add command to output
    addOutput(`${workingDirectory}$ ${command}`, 'command');
    addOutput(`[DEBUG] Executing command via API...`, 'debug');
    
    try {
      // Handle built-in commands
      if (command.trim() === 'clear') {
        setOutput([]);
        addOutput('Terminal cleared', 'info');
        addOutput('', 'output');
        setIsExecuting(false);
        return;
      }
      
      if (command.trim() === 'debug') {
        addOutput('=== DEBUG INFORMATION ===', 'debug');
        addOutput(`Instance ID: ${debugInfo.instanceId}`, 'debug');
        addOutput(`Instance Name: ${debugInfo.instanceName}`, 'debug');
        addOutput(`Instance Status: ${debugInfo.instanceStatus}`, 'debug');
        addOutput(`API Endpoint: ${debugInfo.apiEndpoint}`, 'debug');
        addOutput(`Working Directory: ${workingDirectory}`, 'debug');
        addOutput(`Command History: ${commandHistory.length} commands`, 'debug');
        addOutput('=========================', 'debug');
        setIsExecuting(false);
        return;
      }
      
      if (command.trim().startsWith('cd ')) {
        const newDir = command.trim().substring(3).trim() || '/';
        setWorkingDirectory(newDir);
        addOutput(`[DEBUG] Changed directory to: ${newDir}`, 'debug');
        setIsExecuting(false);
        return;
      }
      
      // Execute command via API
      addOutput(`[DEBUG] Sending API request to: /api/instances/${instance.id}/execute_command/`, 'debug');
      
      const response = await executeCommand(instance.id, {
        command: command.trim(),
        working_directory: workingDirectory,
        timeout: 30
      });

      const result = response.data;
      const executionTime = Date.now() - startTime;
      
      addOutput(`[DEBUG] Command completed in ${executionTime}ms`, 'debug');
      addOutput(`[DEBUG] Exit code: ${result.exit_code}`, 'debug');
      
      // Display output
      if (result.stdout) {
        addOutput('--- STDOUT ---', 'debug');
        addOutput(result.stdout, 'output');
      }
      
      if (result.stderr) {
        addOutput('--- STDERR ---', 'debug');
        addOutput(result.stderr, 'error');
      }
      
      if (result.exit_code !== 0) {
        addOutput(`[WARNING] Command exited with code: ${result.exit_code}`, 'warning');
      } else {
        addOutput(`[DEBUG] Command executed successfully`, 'debug');
      }
      
      // Update working directory if it was a successful cd command
      if (result.working_directory && result.working_directory !== workingDirectory) {
        setWorkingDirectory(result.working_directory);
        addOutput(`[DEBUG] Working directory updated to: ${result.working_directory}`, 'debug');
      }
      
    } catch (error) {
      const executionTime = Date.now() - startTime;
      console.error('Command execution error:', error);
      
      addOutput(`[ERROR] Command failed after ${executionTime}ms`, 'error');
      addOutput(`[ERROR] Status: ${error.response?.status}`, 'error');
      addOutput(`[ERROR] Response: ${error.response?.statusText}`, 'error');
      
      const errorMessage = error.response?.data?.error || error.message || 'Command execution failed';
      addOutput(`Error: ${errorMessage}`, 'error');
      
      // Show detailed error for debugging
      if (error.response?.data) {
        addOutput(`[DEBUG] Full error response: ${JSON.stringify(error.response.data, null, 2)}`, 'error');
      }
      
      toast.error('Command execution failed - check terminal for details');
    } finally {
      setIsExecuting(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !isExecuting) {
      const command = currentCommand.trim();
      if (command) {
        // Add to history
        if (command !== commandHistory[commandHistory.length - 1]) {
          setCommandHistory(prev => [...prev, command]);
        }
        setHistoryIndex(-1);
        
        // Execute command
        executeCommandInContainer(command);
        setCurrentCommand('');
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (commandHistory.length > 0) {
        const newIndex = historyIndex + 1;
        if (newIndex < commandHistory.length) {
          setHistoryIndex(newIndex);
          setCurrentCommand(commandHistory[commandHistory.length - 1 - newIndex]);
        }
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCurrentCommand(commandHistory[commandHistory.length - 1 - newIndex]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCurrentCommand('');
      }
    }
  };

  const getOutputStyle = (type) => {
    switch (type) {
      case 'command':
        return 'text-blue-400 font-semibold';
      case 'error':
        return 'text-red-400';
      case 'warning':
        return 'text-yellow-400';
      case 'info':
        return 'text-green-400';
      case 'debug':
        return 'text-purple-400 text-xs';
      case 'output':
      default:
        return 'text-gray-200';
    }
  };

  const formatOutput = (text) => {
    // Basic text formatting - split by newlines and preserve spaces
    return text.split('\n').map((line, index) => (
      <div key={index} style={{ whiteSpace: 'pre-wrap' }}>
        {line}
      </div>
    ));
  };

  const quickCommands = [
    'ls -la',
    'pwd',
    'whoami',
    'echo "Hello from container"',
    'cat /etc/os-release',
    'ps aux | head',
    'debug',
    'clear'
  ];

  return (
    <div className="h-full flex flex-col bg-gray-900 text-white">
      {/* Terminal Header */}
      <div className="bg-gray-800 px-4 py-2 border-b border-gray-700 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <div className="flex space-x-1">
            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          </div>
          <span className="text-sm text-gray-300">
            DEBUG Terminal - {instance?.name} ({workingDirectory})
          </span>
        </div>
        <div className="text-xs text-gray-400 flex items-center space-x-4">
          <span>Status: {instance?.status}</span>
          <span>{isExecuting ? 'Executing...' : 'Ready'}</span>
        </div>
      </div>

      {/* Quick Commands */}
      <div className="bg-gray-800 px-4 py-2 border-b border-gray-700">
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-gray-400 mr-2">Test Commands:</span>
          {quickCommands.map((cmd) => (
            <button
              key={cmd}
              onClick={() => {
                setCurrentCommand(cmd);
                if (inputRef.current) {
                  inputRef.current.focus();
                }
              }}
              disabled={isExecuting}
              className="px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded text-gray-300 disabled:opacity-50"
            >
              {cmd}
            </button>
          ))}
        </div>
      </div>

      {/* Debug Info Panel */}
      <div className="bg-gray-750 px-4 py-1 border-b border-gray-700 text-xs text-purple-300">
        API: /api/instances/{instance?.id}/execute_command/ | 
        Container: {instance?.status} | 
        History: {commandHistory.length} commands
      </div>

      {/* Terminal Output */}
      <div 
        ref={outputRef}
        onScroll={handleScroll}
        className="flex-1 p-4 overflow-y-auto font-mono text-sm leading-relaxed"
        style={{ minHeight: '300px', maxHeight: '50vh' }}
      >
        {output.map((item) => (
          <div key={item.id} className={getOutputStyle(item.type)}>
            <span className="text-gray-500 text-xs mr-2">[{item.formattedTime}]</span>
            {formatOutput(item.text)}
          </div>
        ))}
        {/* Current command line */}
        <div className="flex items-center mt-2">
          <span className="text-green-400 mr-2">{workingDirectory}$</span>
          <input
            ref={inputRef}
            type="text"
            value={currentCommand}
            onChange={(e) => setCurrentCommand(e.target.value)}
            onKeyDown={handleKeyPress}
            disabled={isExecuting}
            className="flex-1 bg-transparent outline-none text-gray-200 disabled:opacity-50"
            placeholder={isExecuting ? "Executing..." : "Type command... (try 'debug' for info)"}
            autoComplete="off"
            spellCheck="false"
          />
          {isExecuting && (
            <div className="ml-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400"></div>
            </div>
          )}
        </div>
        {/* Scroll to bottom button */}
        {!isScrolledToBottom && (
          <button
            onClick={() => {
              if (outputRef.current) {
                outputRef.current.scrollTop = outputRef.current.scrollHeight;
              }
            }}
            className="fixed bottom-24 right-8 z-50 px-3 py-1 bg-blue-600 text-white rounded shadow hover:bg-blue-700 text-xs"
            style={{ position: 'absolute', right: 0, bottom: 0 }}
          >
            Scroll to bottom
          </button>
        )}
      </div>

      {/* Terminal Footer */}
      <div className="bg-gray-800 px-4 py-2 border-t border-gray-700 text-xs text-gray-400">
        <div className="flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <span>↑↓ for history | "clear" to clear | "debug" for info</span>
            <button
              onClick={scrollToBottom}
              className="px-2 py-1 bg-blue-600 text-white rounded text-xs hover:bg-blue-700"
            >
              ⬇ Bottom
            </button>
          </div>
          <div>
            Commands: {commandHistory.length} | Instance: {instance?.id}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DebugWebTerminal;
