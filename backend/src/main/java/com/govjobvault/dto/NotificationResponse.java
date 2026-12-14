package com.govjobvault.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.govjobvault.enums.NotificationType;
import lombok.*;
import java.time.LocalDateTime;

@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class NotificationResponse {

    private Long id;
    private String title;
    private String message;
    private NotificationType type;

    @JsonProperty("isRead")
    private boolean isRead;

    private Long relatedApplicationId;
    private LocalDateTime createdAt;
}
