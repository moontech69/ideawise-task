import {AppRegistry} from 'react-native';
import {name as appName} from './package.json';

// Import App with error handling
let App;
try {
  App = require('./src/App').default;
} catch (error) {
  console.error('Error loading App component:', error);
  // Create a minimal error component as fallback
  const React = require('react');
  const {View, Text} = require('react-native');
  App = () => (
    <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
      <Text>Error loading app. Please check the console.</Text>
    </View>
  );
}

AppRegistry.registerComponent(appName, () => App);