import { DEFAULT_ALERT_PREFERENCES, parseAlertPreferences } from './alert-settings.storage';

describe('parseAlertPreferences', () => {
  it('usa i default per dati assenti o corrotti', () => {
    expect(parseAlertPreferences(null)).toEqual(DEFAULT_ALERT_PREFERENCES);
    expect(parseAlertPreferences('{')).toEqual(DEFAULT_ALERT_PREFERENCES);
  });

  it('conserva i campi validi e corregge gli altri', () => {
    const parsed = parseAlertPreferences(
      JSON.stringify({ chimeEnabled: false, chimeVolume: 7, ambient: 'mare' }),
    );

    expect(parsed).toEqual({
      ...DEFAULT_ALERT_PREFERENCES,
      chimeEnabled: false,
      chimeVolume: 1,
    });
  });
});
