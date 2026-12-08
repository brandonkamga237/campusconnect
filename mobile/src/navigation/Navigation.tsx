import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BookOpen, CircleUser, LayoutDashboard, Users } from 'lucide-react-native';
import { AccountScreen } from '../screens/AccountScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { UsersScreen } from '../screens/UsersScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ForgotPasswordScreen, ResetPasswordScreen } from '../screens/auth/PasswordScreens';
import { RegisterScreen, VerifyEmailScreen } from '../screens/auth/RegisterScreens';
import { CatalogScreen } from '../screens/studies/CatalogScreen';
import { CyclesScreen } from '../screens/studies/CyclesScreen';
import { FieldScreen } from '../screens/studies/FieldScreen';
import { colors, fonts } from '../theme';
import { useAuth } from '../ui/hooks';
import type { AuthStackParams, StudiesStackParams, TabParams } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParams>();
const StudiesStack = createNativeStackNavigator<StudiesStackParams>();
const Tabs = createBottomTabNavigator<TabParams>();

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colors.brand, background: colors.page, card: colors.surface, text: colors.ink, border: colors.line },
};

const header = {
  headerStyle: { backgroundColor: colors.night },
  headerTintColor: colors.onNight,
  headerTitleStyle: { fontFamily: fonts.display, fontSize: 19 },
  headerShadowVisible: false,
  headerBackButtonDisplayMode: 'minimal',
} as const;

export function Navigation() {
  const { user, isAdmin } = useAuth();
  return (
    <NavigationContainer theme={theme}>
      {user ? (
        // `key` : un autre utilisateur repart d'une navigation neuve.
        <Tabs.Navigator
          key={user.id}
          screenOptions={{
            ...header,
            tabBarActiveTintColor: colors.brand,
            tabBarInactiveTintColor: colors.inkSoft,
            tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 15 },
            tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
          }}
        >
          <Tabs.Screen name="Home" component={HomeScreen} options={{ headerShown: false, title: 'Accueil', tabBarIcon: ({ color }) => <LayoutDashboard color={color} size={21} /> }} />
          <Tabs.Screen name="Studies" component={StudiesNavigator} options={{ headerShown: false, title: 'Études', tabBarIcon: ({ color }) => <BookOpen color={color} size={21} /> }} />
          {isAdmin && <Tabs.Screen name="Users" component={UsersScreen} options={{ title: 'Comptes', tabBarIcon: ({ color }) => <Users color={color} size={21} /> }} />}
          <Tabs.Screen name="Account" component={AccountScreen} options={{ title: 'Mon compte', tabBarIcon: ({ color }) => <CircleUser color={color} size={21} /> }} />
        </Tabs.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={header}>
          <AuthStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false, title: 'Connexion' }} />
          <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Déposer ma candidature' }} />
          <AuthStack.Screen name="VerifyEmail" component={VerifyEmailScreen} options={{ title: 'Confirmer l’email' }} />
          <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Mot de passe oublié' }} />
          <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Nouveau mot de passe' }} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

function StudiesNavigator() {
  return (
    <StudiesStack.Navigator screenOptions={header}>
      <StudiesStack.Screen name="Catalog" component={CatalogScreen} options={({ route }) => ({ title: route.params?.parentName ?? 'Études' })} />
      <StudiesStack.Screen name="Field" component={FieldScreen} options={{ title: 'Filière' }} />
      <StudiesStack.Screen name="Cycles" component={CyclesScreen} options={{ title: 'Cycles et niveaux' }} />
    </StudiesStack.Navigator>
  );
}
