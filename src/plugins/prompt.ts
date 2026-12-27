import { Alert } from 'react-native';
import { translate } from '../i18n';
import { useUi } from '../ui';

/** A calm question, shown only when someone taps a feature that needs a companion app. */
export function promptPlugin(name: string): void {
  Alert.alert(name, translate('hub.noticeInstall').replace('{name}', name), [
    { text: translate('hub.notNow'), style: 'cancel' },
    { text: translate('hub.title'), onPress: () => useUi.getState().openPage('plugins') },
  ]);
}
