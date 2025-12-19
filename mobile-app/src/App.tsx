import React, { useEffect } from 'react';
import {
  StatusBar,
  Platform,
  Alert,
} from 'react-native';
import UploadScreen from './screens/UploadScreen';
import permissionService from './services/permissionService';
import uploadService from './services/uploadService';

const App: React.FC = () => {
  useEffect(() => {
    initializeApp();
    
    return () => {
      if (uploadService && typeof uploadService.stopBackgroundUpload === 'function') {
        uploadService.stopBackgroundUpload();
      }
    };
  }, []);

  const initializeApp = async () => {
    try {
      try {
        const permissions = await permissionService.checkPermissions();
        
        if (!permissions.camera || !permissions.storage) {
          Alert.alert(
            'Permissions Required',
            'This app needs camera and storage permissions to function properly.',
            [
              {
                text: 'Grant Permissions',
                onPress: async () => {
                  try {
                    await permissionService.requestPermissions();
                  } catch (permError) {
                    console.error('Error requesting permissions:', permError);
                  }
                },
              },
              {
                text: 'Later',
                style: 'cancel',
              },
            ]
          );
        }
      } catch (permError) {
        console.error('Error checking permissions:', permError);
      }

      try {
        if (uploadService && typeof uploadService.resumeIncompleteUploads === 'function') {
          await uploadService.resumeIncompleteUploads();
        } else {
          console.warn('uploadService not available');
        }
      } catch (uploadError) {
        console.error('Error resuming uploads:', uploadError);
      }
      
    } catch (error) {
      console.error('Error initializing app:', error);
    }
  };

  return (
    <>
      <StatusBar
        barStyle={Platform.OS === 'ios' ? 'light-content' : 'light-content'}
        backgroundColor="#667eea"
        translucent={false}
      />
      <UploadScreen />
    </>
  );
};

export default App;