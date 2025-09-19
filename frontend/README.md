# Incus Management Frontend

A modern React-based frontend for managing Incus instances with comprehensive database tracking and user management.

## Features

### 🚀 **Instance Management**
- **Create Instances**: Full-featured instance creation with all configuration options
- **Instance Table**: Comprehensive table view with search, filtering, and actions
- **Instance Details**: Detailed modal view with tabs for overview, events, resources, and configuration
- **Instance Actions**: Start, stop, restart, and delete instances
- **Bulk Operations**: Create multiple instances at once

### 📊 **Dashboard & Analytics**
- **Overview Dashboard**: Statistics cards, resource utilization, and performance metrics
- **Resource Monitoring**: Real-time CPU, memory, disk, and network usage tracking
- **Status Tracking**: Visual status indicators and instance state management
- **Performance Trends**: Historical resource usage data and charts

### 🔐 **User Management**
- **User Isolation**: Each user can only access their own instances
- **JWT Authentication**: Secure token-based authentication
- **Role-based Access**: Different permissions for different user types

### 🎨 **Modern UI/UX**
- **Responsive Design**: Works on desktop, tablet, and mobile devices
- **Tailwind CSS**: Modern, utility-first CSS framework
- **Lucide Icons**: Beautiful, consistent iconography
- **Dark Mode Ready**: Prepared for future dark mode implementation

## Components

### Core Components

#### `InstanceTable`
- Displays all instances in a comprehensive table format
- Search and filtering capabilities
- Quick action buttons (start, stop, restart, delete)
- Detailed instance information display

#### `InstanceDetails`
- Modal view for detailed instance information
- Tabbed interface (Overview, Events, Resources, Configuration)
- Instance management actions
- Resource usage visualization

#### `CreateInstanceModal`
- Form for creating new instances
- All configuration options (CPU, memory, disk, image, etc.)
- Tag management system
- Validation and error handling

#### `DashboardOverview`
- Statistics cards showing instance counts and resource totals
- Resource utilization progress bars
- Status distribution charts
- Recent activity feed

### Store Management

#### `useIncusStore` (Zustand)
- Centralized state management for all instance data
- API integration with backend endpoints
- Real-time updates and synchronization
- Error handling and loading states

## API Integration

The frontend integrates with the backend through the following API endpoints:

### Instance Management
- `GET /instances/` - List all instances
- `GET /instances/my_instances/` - List user's instances
- `POST /instances/` - Create new instance
- `PUT /instances/{id}/` - Update instance
- `DELETE /instances/{id}/` - Delete instance

### Instance Actions
- `POST /instances/{id}/start/` - Start instance
- `POST /instances/{id}/stop/` - Stop instance
- `POST /instances/{id}/restart/` - Restart instance

### Events & Monitoring
- `GET /instance-events/` - List instance events
- `GET /instance-resource-usage/` - Get resource usage data

## Usage

### Navigation
1. **Instances Tab**: View and manage all your instances
2. **Overview Tab**: See statistics and resource utilization

### Creating Instances
1. Click "Create Instance" button
2. Fill in the required fields (name, resources, image, etc.)
3. Add optional tags and notes
4. Submit the form

### Managing Instances
1. **View Details**: Click the eye icon or use the actions menu
2. **Start/Stop**: Use the play/stop buttons for running instances
3. **Edit**: Modify instance configuration (coming soon)
4. **Delete**: Remove instances with confirmation

### Monitoring Resources
1. Switch to the Overview tab
2. View resource utilization charts
3. Monitor instance status distribution
4. Check recent activity

## Development

### Prerequisites
- Node.js 16+ 
- Yarn or npm
- Backend API running

### Setup
```bash
cd frontend
yarn install
```

### Environment Variables
Create a `.env` file with:
```env
VITE_API_BASE_URL=http://localhost:8000/api
```

### Running the App
```bash
yarn dev
```

### Building for Production
```bash
yarn build
```

## File Structure

```
frontend/src/
├── components/          # Reusable UI components
│   ├── InstanceTable.jsx
│   ├── InstanceDetails.jsx
│   ├── CreateInstanceModal.jsx
│   └── DashboardOverview.jsx
├── store/              # State management
│   └── incus.js        # Zustand store for instances
├── utils/              # Utility functions
│   └── axios.js        # API client configuration
├── views/              # Page components
│   └── incus/          # Incus management views
└── layouts/            # Layout components
```

## Styling

The application uses Tailwind CSS for styling with:
- Consistent color scheme (blue primary, green success, red danger)
- Responsive grid layouts
- Modern card-based design
- Smooth transitions and hover effects
- Icon integration with Lucide React

## Future Enhancements

- [ ] Dark mode support
- [ ] Advanced filtering and sorting
- [ ] Real-time updates via WebSocket
- [ ] Export functionality (CSV, JSON)
- [ ] Advanced charts and graphs
- [ ] Mobile app support
- [ ] Multi-language support

## Contributing

1. Follow the existing code style
2. Use TypeScript for new components
3. Add proper error handling
4. Include loading states
5. Test on different screen sizes
6. Update documentation as needed

## Troubleshooting

### Common Issues

**Instances not loading**
- Check backend API is running
- Verify authentication token
- Check browser console for errors

**Actions not working**
- Ensure user has proper permissions
- Check instance status before actions
- Verify backend endpoints are accessible

**Performance issues**
- Check network requests in browser dev tools
- Verify database queries are optimized
- Consider implementing pagination for large datasets
