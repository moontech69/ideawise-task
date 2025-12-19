import { Platform, Alert, Linking } from 'react-native';
import {
  PERMISSIONS,
  RESULTS,
  request,
  check,
  requestMultiple,
  openSettings,
} from 'react-native-permissions';
import { PermissionStatus } from '../types';

class PermissionService {
  private getPermissions() {
    if (Platform.OS === 'ios') {
      return {
        camera: PERMISSIONS.IOS.CAMERA,
        microphone: PERMISSIONS.IOS.MICROPHONE,
        photoLibrary: PERMISSIONS.IOS.PHOTO_LIBRARY,
      };
    } else {
      return {
        camera: PERMISSIONS.ANDROID.CAMERA,
        microphone: PERMISSIONS.ANDROID.RECORD_AUDIO,
        storage: PERMISSIONS.ANDROID.READ_EXTERNAL_STORAGE,
        writeStorage: PERMISSIONS.ANDROID.WRITE_EXTERNAL_STORAGE,
      };
    }
  }

  async checkPermissions(): Promise<PermissionStatus> {
    const permissions = this.getPermissions();
    const results: PermissionStatus = {
      camera: false,
      storage: false,
      microphone: false,
    };

    try {
      const cameraResult = await check(permissions.camera);
      results.camera = cameraResult === RESULTS.GRANTED;

      const micResult = await check(permissions.microphone);
      results.microphone = micResult === RESULTS.GRANTED;

      if (Platform.OS === 'ios') {
        const photoPermission = permissions.photoLibrary;
        if (!photoPermission) {
          results.storage = false;
        } else {
          const photoResult = await check(photoPermission);
          results.storage = photoResult === RESULTS.GRANTED;
        }
      } else {
        const storagePermission = permissions.storage;
        const writePermission = permissions.writeStorage;

        if (!storagePermission || !writePermission) {
          results.storage = false;
        } else {
          const storageResult = await check(storagePermission);
          const writeStorageResult = await check(writePermission);
          results.storage =
            storageResult === RESULTS.GRANTED &&
            writeStorageResult === RESULTS.GRANTED;
        }
      }

      return results;
    } catch (error) {
      console.error('Error checking permissions:', error);
      return results;
    }
  }

  async requestPermissions(): Promise<PermissionStatus> {
    const permissions = this.getPermissions();
    const results: PermissionStatus = {
      camera: false,
      storage: false,
      microphone: false,
    };

    try {
      let permissionsToRequest: any[] = [];

      if (Platform.OS === 'ios') {
        permissionsToRequest = [
          permissions.camera,
          permissions.microphone,
          permissions.photoLibrary,
        ];
      } else {
        permissionsToRequest = [
          permissions.camera,
          permissions.microphone,
          permissions.storage,
          permissions.writeStorage,
        ];
      }

      const requestResults = await requestMultiple(permissionsToRequest);

      results.camera = requestResults[permissions.camera] === RESULTS.GRANTED;
      results.microphone = requestResults[permissions.microphone] === RESULTS.GRANTED;

      if (Platform.OS === 'ios') {
        const photoPermission = permissions.photoLibrary;
        if (photoPermission) {
          results.storage = requestResults[photoPermission] === RESULTS.GRANTED;
        }
      } else {
        if (permissions.storage && permissions.writeStorage) {
          results.storage =
            requestResults[permissions.storage] === RESULTS.GRANTED &&
            requestResults[permissions.writeStorage] === RESULTS.GRANTED;
        }

      }

      return results;
    } catch (error) {
      console.error('Error requesting permissions:', error);
      return results;
    }
  }

  async requestCameraPermission(): Promise<boolean> {
    const permissions = this.getPermissions();
    
    try {
      const result = await request(permissions.camera);
      return result === RESULTS.GRANTED;
    } catch (error) {
      console.error('Error requesting camera permission:', error);
      return false;
    }
  }

  async requestStoragePermission(): Promise<boolean> {
    const permissions = this.getPermissions();

    try {
      if (Platform.OS === 'ios') {
        const photoPermission = permissions.photoLibrary;
        if (!photoPermission) return false;

        const result = await request(photoPermission);
        return result === RESULTS.GRANTED;
      } else {
        const storagePermission = permissions.storage;
        const writePermission = permissions.writeStorage;

        if (!storagePermission || !writePermission) return false;

        const results = await requestMultiple([
          storagePermission,
          writePermission,
        ]);

        return (
          results[storagePermission] === RESULTS.GRANTED &&
          results[writePermission] === RESULTS.GRANTED
        );
      }
    } catch (error) {
      console.error('Error requesting storage permission:', error);
      return false;
    }
  }


  showPermissionDeniedAlert(permissionType: string): void {
    Alert.alert(
      'Permission Required',
      `${permissionType} permission is required to use this feature. Please enable it in settings.`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Open Settings',
          onPress: () => openSettings(),
        },
      ]
    );
  }

  async isPermissionPermanentlyDenied(permission: any): Promise<boolean> {
    try {
      const result = await check(permission);
      return result === RESULTS.BLOCKED;
    } catch (error) {
      console.error('Error checking permission status:', error);
      return false;
    }
  }

  handlePermissionResult(
    result: string,
    permissionType: string,
    onGranted: () => void,
    onDenied?: () => void
  ): void {
    switch (result) {
      case RESULTS.GRANTED:
        onGranted();
        break;
      case RESULTS.DENIED:
        this.showPermissionDeniedAlert(permissionType);
        if (onDenied) onDenied();
        break;
      case RESULTS.BLOCKED:
        this.showPermissionDeniedAlert(permissionType);
        if (onDenied) onDenied();
        break;
      case RESULTS.UNAVAILABLE:
        Alert.alert(
          'Feature Unavailable',
          `${permissionType} is not available on this device.`
        );
        if (onDenied) onDenied();
        break;
      default:
        if (onDenied) onDenied();
        break;
    }
  }
}

export const permissionService = new PermissionService();
export default permissionService;