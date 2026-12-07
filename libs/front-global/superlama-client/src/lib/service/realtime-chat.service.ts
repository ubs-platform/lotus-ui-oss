import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import {
  ChatMessageDTO,
  ChatMessageStreamDTO,
  UserSendingMessageDto,
} from '@ubs-platform/superlama-common';
import { objectToQueryParameters } from '@lotus/front-global/object-to-query-parameters';
import { Observable } from 'rxjs';

export interface FindMessageInput {
  sessionId: string;
  beforeDate?: string;
  lastChatMessageId?: string;
}
@Injectable()
export class RealtimeChatService {
  private readonly serviceUrl = '/api/superlama/realtime-chat';

  constructor(private httpClient: HttpClient) {}

  findMessagesBySessionId(f: FindMessageInput): Observable<ChatMessageDTO[]> {
    return this.httpClient
      .get<ChatMessageDTO[]>(`${this.serviceUrl}?${objectToQueryParameters(f)}`)
      .pipe();
  }

  sendMessage(f: UserSendingMessageDto): Observable<ChatMessageDTO> {
    return this.httpClient.post<ChatMessageDTO>(`${this.serviceUrl}`, f).pipe();
  }

  /**
   * Streams the session's messages. EventSource cannot send the JWT, so a
   * short-lived listen ticket is obtained first. Unsubscribing closes the
   * connection.
   */
  listenSession(sessionId: string): Observable<ChatMessageStreamDTO> {
    return new Observable<ChatMessageStreamDTO>((subscriber) => {
      let sse: EventSource | undefined;
      const ticketSubscription = this.httpClient
        .post<{ ticket: string }>(
          `${this.serviceUrl}/session/${encodeURIComponent(sessionId)}/listen-ticket`,
          {}
        )
        .subscribe({
          next: ({ ticket }) => {
            sse = new EventSource(
              `${this.serviceUrl}/session/${encodeURIComponent(sessionId)}/listen?ticket=${encodeURIComponent(ticket)}`
            );
            sse.addEventListener('message', (ev) => {
              subscriber.next(JSON.parse(ev.data));
            });
            sse.addEventListener('error', (ev) => {
              subscriber.error(ev);
            });
          },
          error: (err) => subscriber.error(err),
        });
      return () => {
        ticketSubscription.unsubscribe();
        sse?.close();
      };
    });
  }
}
