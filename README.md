# Banking Receipt Processor - User-Specific System

This application has been updated to support user-specific data processing and storage. Each user now has their own isolated data in the database.

## Features

### Backend (Python)
- **User-specific PDF processing**: Each user's receipts are processed and stored separately
- **CSV processing**: Parse and store bank statement transactions from CSV files
- **Command-line interface**: Accepts user credentials as command-line arguments
- **Firestore integration**: Stores receipts with user-specific filtering
- **Email processing**: Fetches and processes PDF attachments from user's email
- **REST API**: Flask API for frontend-backend communication

### Frontend (React)
- **User authentication**: Login and signup functionality
- **User-specific data display**: Shows only the logged-in user's receipts
- **Real-time data**: Fetches data directly from Firestore
- **Search and filtering**: Search through user's receipts
- **CSV upload**: Upload bank statement CSV files for transaction processing
- **PDF processing**: Trigger PDF receipt processing from email
- **Responsive design**: Modern UI with sorting and pagination

## Setup

### Prerequisites
- Python 3.8+
- Node.js 18+ (for frontend)
- Firebase project with Firestore enabled
- Gmail account with App Password

### Option 1: Docker Setup (Recommended)

The easiest way to run the application is using Docker:

1. **Install Docker Desktop** from [docker.com](https://www.docker.com/products/docker-desktop/)

2. **Setup Firebase credentials**:
   ```bash
   mkdir secrets
   # Copy your Firebase service account JSON to secrets/firebase-credentials.json
   ```

3. **Run the application**:
   ```bash
   ./run-docker.sh
   ```

4. **Access the application**:
   - Frontend: http://localhost:5173
   - API Server: http://localhost:5000

For detailed Docker instructions, see [DOCKER_README.md](DOCKER_README.md)

### Option 2: Manual Setup

### Backend Setup
1. Install Python dependencies:
   ```bash
   cd server
   pip install -r requirements.txt
   ```

2. Set up environment variables:
   ```bash
   # Create .env file in server directory
   GOOGLE_APPLICATION_CREDENTIALS=path/to/your/firebase-service-account.json
   ```

### Frontend Setup
1. Install dependencies:
   ```bash
   cd web
   npm install
   ```

2. Update Firebase configuration in `web/src/firebase.js` with your project details.

## Usage

### Running the Backend

#### Method 1: Direct command-line usage
```bash
cd server
python main.py --username your_username --email your_email@gmail.com --password your_app_password
```

#### Method 2: Using the helper script
```bash
cd server
python run_with_user.py
```
This will prompt you for credentials interactively.

### Running the Frontend
```bash
cd web
npm run dev
```

## User Flow

1. **Sign Up**: Users create an account with username and password
2. **Login**: Users authenticate with their credentials
3. **Data Processing**: 
   - Upload CSV bank statements for transaction processing
   - Trigger PDF receipt processing from email
4. **Data Display**: Frontend shows only the authenticated user's receipts with source indicators

## Database Structure

### Users Collection
```
users/{username}
├── username: string
├── hashedPassword: string
└── createdAt: timestamp
```

### Receipts Collection
```
receipts/{receipt_id}
├── username: string (user-specific)
├── supplier: string
├── bill_date: string
├── amount_due: number
├── source: string (pdf or csv_upload)
└── created_at: timestamp
```

## Security Features

- **Password hashing**: Passwords are hashed using bcrypt
- **User isolation**: Each user can only access their own data
- **Input validation**: All user inputs are validated
- **Secure authentication**: Proper login/logout flow

## API Changes

### Backend API
- `main.py` now accepts user credentials as command-line arguments
- All receipts are stored with a `username` field for filtering
- Email processing is user-specific

### Frontend API
- Added login/signup functionality
- Data fetching is filtered by authenticated user
- Real-time updates from Firestore

## Example Usage

1. **Create a new user**:
   - Go to the web interface
   - Click "Sign Up"
   - Enter username and password
   - Account is created in Firestore

2. **Upload CSV bank statement**:
   - Login to the web interface
   - Click "Upload CSV" button
   - Select a CSV file with transaction data
   - System automatically processes and stores transactions

3. **Process PDF receipts**:
   ```bash
   python main.py --username john_doe --email john@gmail.com --password app_password_123
   ```

4. **View user's receipts**:
   - Login to the web interface
   - View, search, and sort your receipts
   - See source indicators (PDF vs CSV) for each transaction
   - All data is user-specific

## CSV Format Support

The system supports various CSV formats:
- **Date formats**: MM/DD/YYYY, YYYY-MM-DD, DD/MM/YYYY
- **Column names**: Date, Transaction Date, Description, Payee, Amount, Debit, Credit
- **Auto-detection**: System automatically detects column types
- **Flexible parsing**: Handles different CSV structures and formats

## Troubleshooting

### Common Issues
1. **Firebase connection errors**: Check your service account credentials
2. **Email processing errors**: Verify Gmail app password is correct
3. **Frontend build errors**: Ensure all dependencies are installed

### Logs
- Backend logs are printed to console
- Frontend errors are shown in browser console
- Check Firebase console for database operations

## Development

### Adding New Features
1. Backend: Add new fields to the receipt document structure
2. Frontend: Update the display component to show new fields
3. Database: Ensure proper indexing for new query patterns

### Testing
- Test user isolation by creating multiple accounts
- Verify data is properly filtered by user
- Test authentication flow thoroughly 