package com.github.f462.klockin.wear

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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import java.util.Calendar
import kotlinx.coroutines.delay

private const val REFRESH_INTERVAL_MS = 5_000L

/**
 * Single-screen companion UI: shows the active timesheet state (polled from
 * the phone app) and offers start / pause / resume / stop controls.
 */
@Composable
fun WearApp() {
  val context = LocalContext.current
  var state by remember { mutableStateOf(WearClient.readState(context)) }

  val refreshState = { state = WearClient.readState(context) }

  LaunchedEffect(Unit) {
    while (true) {
      refreshState()
      delay(REFRESH_INTERVAL_MS)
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
      LiveTimeText()
    }

    StateContent(state = state) { action ->
      WearClient.sendCommand(context, action)
      // Refresh right away instead of waiting for the next poll tick. The
      // phone app updates its snapshot after processing the command.
      refreshState()
    }
  }
}

/** Ticking clock, updated once a second (stand-in for Wear's TimeText). */
@Composable
private fun LiveTimeText() {
  var now by remember { mutableStateOf(System.currentTimeMillis()) }

  LaunchedEffect(Unit) {
    while (true) {
      now = System.currentTimeMillis()
      delay(1_000L)
    }
  }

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
  state: WearClient.State?,
  onCommand: (String) -> Unit,
) {
  val now = System.currentTimeMillis()

  Column(
    modifier = Modifier.fillMaxWidth(),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    if (state == null) {
      Text(
        text = stringResource(R.string.phone_unreachable),
        color = MaterialTheme.colorScheme.error,
      )
      Text(
        text = stringResource(R.string.phone_unreachable_hint),
        style = MaterialTheme.typography.bodySmall,
      )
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
