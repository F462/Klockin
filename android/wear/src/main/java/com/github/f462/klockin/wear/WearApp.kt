package com.github.f462.klockin.wear

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import java.util.Calendar
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val REFRESH_INTERVAL_MS = 5_000L

/**
 * Single-screen companion UI: shows the active timesheet state (streamed from
 * the phone app over Bluetooth RFCOMM) and offers start / pause / resume / stop
 * controls.
 */
@Composable
fun WearApp() {
  val context = LocalContext.current
  val scope = rememberCoroutineScope()
  val uiState by WearClient.uiState.collectAsState()
  var connectionTrigger by remember { mutableStateOf(0) }

  val permissionLauncher = rememberLauncherForActivityResult(
    ActivityResultContracts.RequestPermission(),
  ) { granted ->
    if (granted) {
      connectionTrigger++
    }
  }

  val requestBluetoothPermission = {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      permissionLauncher.launch(Manifest.permission.BLUETOOTH_CONNECT)
    }
  }

  LaunchedEffect(Unit) {
    if (!WearClient.hasBluetoothPermission(context)) {
      requestBluetoothPermission()
    }
  }

  LaunchedEffect(connectionTrigger) {
    WearClient.observePhone(context)
  }

  LaunchedEffect(Unit) {
    while (true) {
      delay(REFRESH_INTERVAL_MS)
      WearClient.requestRefresh()
    }
  }

  DisposableEffect(Unit) {
    onDispose {
      WearClient.disconnect()
    }
  }

  var now by remember { mutableStateOf(System.currentTimeMillis()) }
  LaunchedEffect(Unit) {
    while (true) {
      now = System.currentTimeMillis()
      delay(1_000L)
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .padding(horizontal = 24.dp, vertical = 16.dp),
    verticalArrangement = Arrangement.SpaceBetween,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Text(
        stringResource(R.string.app_name),
        style = MaterialTheme.typography.labelLarge,
      )
      LiveTimeText(now = now)
    }

    StateContent(
      uiState = uiState,
      now = now,
      onRequestPermission = requestBluetoothPermission,
      onCommand = { action ->
        scope.launch {
          WearClient.sendCommand(action)
        }
      },
    )
  }
}

/** Ticking clock, updated once a second (stand-in for Wear's TimeText). */
@Composable
private fun LiveTimeText(now: Long) {
  val time = remember(now) {
    val calendar = Calendar.getInstance().apply { timeInMillis = now }
    "%02d:%02d".format(
      calendar.get(Calendar.HOUR_OF_DAY) % 12,
      calendar.get(Calendar.MINUTE),
    )
  }
  Text(time, style = MaterialTheme.typography.titleMedium)
}

@Composable
private fun StateContent(
  uiState: WearClient.UiState,
  now: Long,
  onRequestPermission: () -> Unit,
  onCommand: (String) -> Unit,
) {
  Column(
    modifier = Modifier.fillMaxWidth(),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    val state = uiState.state
    if (state == null) {
      when (uiState.status) {
        WearClient.ConnectionStatus.PERMISSION_REQUIRED -> {
          Text(
            text = stringResource(R.string.permission_required),
            color = MaterialTheme.colorScheme.error,
            textAlign = TextAlign.Center,
          )
          Button(
            onClick = onRequestPermission,
            modifier = Modifier
              .fillMaxWidth()
              .padding(top = 8.dp),
          ) {
            Text(stringResource(R.string.grant_permission))
          }
        }
        WearClient.ConnectionStatus.BLUETOOTH_OFF -> {
          Text(
            text = stringResource(R.string.bluetooth_off),
            color = MaterialTheme.colorScheme.error,
            textAlign = TextAlign.Center,
          )
          Text(
            text = stringResource(R.string.bluetooth_off_hint),
            style = MaterialTheme.typography.bodySmall,
            textAlign = TextAlign.Center,
          )
        }
        WearClient.ConnectionStatus.CONNECTING -> {
          Text(
            text = stringResource(R.string.connecting),
            style = MaterialTheme.typography.bodyMedium,
            textAlign = TextAlign.Center,
          )
        }
        WearClient.ConnectionStatus.PHONE_UNREACHABLE,
        WearClient.ConnectionStatus.CONNECTED -> {
          Text(
            text = stringResource(R.string.phone_unreachable),
            color = MaterialTheme.colorScheme.error,
            textAlign = TextAlign.Center,
          )
          Text(
            text = stringResource(R.string.phone_unreachable_hint),
            style = MaterialTheme.typography.bodySmall,
            textAlign = TextAlign.Center,
          )
        }
      }
      return
    }

    Text(
      text = when {
        state.paused -> stringResource(R.string.status_paused)
        state.active -> stringResource(R.string.status_running)
        else -> stringResource(R.string.status_stopped)
      },
      style = MaterialTheme.typography.titleMedium,
    )

    if (state.active) {
      Text(
        text = WearClient.formatDuration(WearClient.currentSeconds(state, now)),
        style = MaterialTheme.typography.headlineMedium,
      )
    }

    Text(
      text = stringResource(
        R.string.today_total,
        WearClient.formatDuration(WearClient.totalSecondsToday(state, now)),
      ),
      style = MaterialTheme.typography.bodyLarge,
    )

    if (state.workdaySeconds > 0) {
      Text(
        text = stringResource(
          R.string.day_target,
          WearClient.formatDuration(state.workdaySeconds.toLong()),
        ),
        style = MaterialTheme.typography.bodySmall,
      )
    }

    if (state.active) {
      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Button(
          onClick = { onCommand(if (state.paused) WearClient.CMD_RESUME else WearClient.CMD_PAUSE) },
          modifier = Modifier.weight(1f),
        ) {
          Text(
            if (state.paused) stringResource(R.string.resume) else stringResource(R.string.pause),
          )
        }
        Button(
          onClick = { onCommand(WearClient.CMD_STOP) },
          modifier = Modifier.weight(1f),
        ) {
          Text(stringResource(R.string.stop))
        }
      }
    } else {
      Button(
        onClick = { onCommand(WearClient.CMD_TOGGLE) },
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(stringResource(R.string.start))
      }
    }
  }
}
