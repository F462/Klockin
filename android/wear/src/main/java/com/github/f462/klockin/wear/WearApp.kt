package com.github.f462.klockin.wear

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LocalContentColor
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
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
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
    modifier = Modifier
      .fillMaxSize()
      .padding(vertical = 8.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.SpaceBetween,
  ) {
    val state = uiState.state
    if (state == null) {
      Spacer(Modifier.weight(1f))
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
      Spacer(Modifier.weight(1f))
      return
    }

    Column(
      modifier = Modifier.fillMaxWidth(),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      ProjectActivityInfo(
        projectName = state.projectName,
        activityName = state.activityName,
      )

      Text(
        text = when {
          state.paused -> stringResource(R.string.status_paused)
          state.active -> stringResource(R.string.status_running)
          else -> stringResource(R.string.status_stopped)
        },
        style = MaterialTheme.typography.labelLarge,
        fontWeight = FontWeight.SemiBold,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )

      if (state.active) {
        Text(
          text = WearClient.formatDuration(WearClient.currentSeconds(state, now)),
          style = MaterialTheme.typography.headlineMedium,
          fontWeight = FontWeight.Bold,
        )
      }

      Text(
        text = stringResource(
          R.string.today_total,
          WearClient.formatDuration(WearClient.totalSecondsToday(state, now)),
        ),
        style = MaterialTheme.typography.bodyMedium,
      )

      if (state.workdaySeconds > 0) {
        Text(
          text = stringResource(
            R.string.day_target,
            WearClient.formatDuration(state.workdaySeconds.toLong()),
          ),
          style = MaterialTheme.typography.bodySmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }
    }

    ActionButtons(state = state, onCommand = onCommand)
  }
}

@Composable
private fun ActionButtons(
  state: WearClient.State,
  onCommand: (String) -> Unit,
) {
  if (state.active) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      ActionButton(
        label = if (state.paused) {
          stringResource(R.string.resume)
        } else {
          stringResource(R.string.pause)
        },
        icon = if (state.paused) ActionIconKind.Play else ActionIconKind.Pause,
        modifier = Modifier.weight(1f),
        onClick = { onCommand(if (state.paused) WearClient.CMD_RESUME else WearClient.CMD_PAUSE) },
      )
      ActionButton(
        label = stringResource(R.string.stop),
        icon = ActionIconKind.Stop,
        modifier = Modifier.weight(1f),
        colors = ButtonDefaults.buttonColors(
          containerColor = MaterialTheme.colorScheme.error,
          contentColor = MaterialTheme.colorScheme.onError,
        ),
        onClick = { onCommand(WearClient.CMD_STOP) },
      )
    }
  } else {
    ActionButton(
      label = stringResource(R.string.start),
      icon = ActionIconKind.Play,
      modifier = Modifier.fillMaxWidth(),
      onClick = { onCommand(WearClient.CMD_TOGGLE) },
    )
  }
}

@Composable
private fun ActionButton(
  label: String,
  icon: ActionIconKind,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  colors: ButtonColors = ButtonDefaults.buttonColors(),
) {
  Button(
    onClick = onClick,
    modifier = modifier.heightIn(min = 72.dp),
    shape = RoundedCornerShape(50),
    colors = colors,
    contentPadding = PaddingValues(horizontal = 24.dp, vertical = 16.dp),
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.Center,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      ActionIcon(kind = icon, modifier = Modifier.size(30.dp))
      Spacer(Modifier.width(12.dp))
      Text(
        text = label,
        style = MaterialTheme.typography.titleLarge,
        fontWeight = FontWeight.SemiBold,
        maxLines = 1,
      )
    }
  }
}

/**
 * The project and activity of the running (or paused) timesheet, streamed
 * from the phone app. Hidden entirely when nothing is selected.
 */
@Composable
private fun ProjectActivityInfo(
  projectName: String,
  activityName: String,
) {
  if (projectName.isBlank() && activityName.isBlank()) return

  Column(
    modifier = Modifier.fillMaxWidth(),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Text(
      text = projectName.ifBlank { stringResource(R.string.no_project) },
      style = MaterialTheme.typography.titleLarge,
      fontWeight = FontWeight.SemiBold,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
    if (activityName.isNotBlank()) {
      Text(
        text = activityName,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

private enum class ActionIconKind { Play, Pause, Stop }

/**
 * Minimal geometric play / pause / stop glyph drawn on a canvas, which keeps
 * the dependency surface small (no material-icons-extended artifact needed
 * for three shapes).
 */
@Composable
private fun ActionIcon(
  kind: ActionIconKind,
  modifier: Modifier = Modifier,
  tint: Color = LocalContentColor.current,
) {
  Canvas(modifier = modifier) {
    val radius = size.minDimension / 2f
    val centerX = size.width / 2f
    val centerY = size.height / 2f
    when (kind) {
      ActionIconKind.Play -> {
        drawPath(
          Path().apply {
            moveTo(centerX - radius * 0.32f, centerY - radius * 0.78f)
            lineTo(centerX + radius * 0.82f, centerY)
            lineTo(centerX - radius * 0.32f, centerY + radius * 0.78f)
            close()
          },
          tint,
        )
      }
      ActionIconKind.Pause -> {
        val barWidth = radius * 0.44f
        val barHeight = size.minDimension * 0.72f
        val gap = radius * 0.34f
        val top = centerY - barHeight / 2f
        val corner = CornerRadius(barWidth / 2f)
        drawRoundRect(
          color = tint,
          topLeft = Offset(centerX - gap - barWidth, top),
          size = Size(barWidth, barHeight),
          cornerRadius = corner,
        )
        drawRoundRect(
          color = tint,
          topLeft = Offset(centerX + gap, top),
          size = Size(barWidth, barHeight),
          cornerRadius = corner,
        )
      }
      ActionIconKind.Stop -> {
        val side = size.minDimension * 0.74f
        drawRoundRect(
          color = tint,
          topLeft = Offset(centerX - side / 2f, centerY - side / 2f),
          size = Size(side, side),
          cornerRadius = CornerRadius(side * 0.22f),
        )
      }
    }
  }
}
